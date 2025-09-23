// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Tracks fractional positions and dividends per property.
///         - Token self-registers each property (safety).
///         - Primary buys and secondary transfers update positions.
///         - Dividends use accPerShare accounting (fair across transfers).
contract DividendManager {
    // --- admin ---
    address public owner;
    modifier onlyOwner() { require(msg.sender == owner, "not owner"); _; }

    constructor() { owner = msg.sender; }

    // --- token gate (per property) ---
    mapping(uint256 => address) public tokenByProperty; // propertyId => token
    modifier onlyToken(uint256 propertyId) {
        require(tokenByProperty[propertyId] == msg.sender, "only token");
        _;
    }

    // --- supply & positions ---
    mapping(uint256 => uint256) public totalSharesByProperty;    // propertyId => total shares
    uint256 private constant ACC_SCALE = 1e18;                   // fixed-point scale

    struct Position {
        // variable packing: 96 + 160 = 256 bits
        uint96  shares;       // current shares
        uint160 rewardDebt;   // accPerShare * shares (scaled)
    }
    // propertyId => (investor => position)
    mapping(uint256 => mapping(address => Position)) public positions;

    // --- dividend accounting ---
    // propertyId => accumulated dividend per share (scaled)
    mapping(uint256 => uint256) public accPerShare;

    // --- events ---
    event PropertyRegistered(uint256 indexed propertyId, address indexed token, uint256 totalShares);
    event PurchaseRecorded(address indexed buyer, uint256 indexed propertyId, uint256 shares);
    event TransferRecorded(address indexed from, address indexed to, uint256 indexed propertyId, uint256 shares);
    event DividendDeclared(uint256 indexed propertyId, uint256 amount, uint256 newAccPerShare);
    event DividendClaimed(uint256 indexed propertyId, address indexed user, uint256 amount);

    // --- views ---
    function balanceOf(uint256 propertyId, address user) external view returns (uint256) {
        return positions[propertyId][user].shares;
    }

    function pendingDividend(uint256 propertyId, address user) public view returns (uint256) {
        Position memory p = positions[propertyId][user];
        if (p.shares == 0) return 0;
        uint256 accrued = (uint256(p.shares) * accPerShare[propertyId]) / ACC_SCALE;
        if (accrued <= uint256(p.rewardDebt)) return 0;
        return accrued - uint256(p.rewardDebt);
    }

    // --- lifecycle ---
    /// @dev Token must self-register (msg.sender == token).
    function registerProperty(uint256 propertyId, uint256 totalShares, address token) external {
        require(token != address(0), "bad token");
        require(totalShares > 0, "bad shares");
        require(tokenByProperty[propertyId] == address(0), "already registered");
        require(token == msg.sender, "token must self-register"); // safety
        tokenByProperty[propertyId] = token;
        totalSharesByProperty[propertyId] = totalShares;
        emit PropertyRegistered(propertyId, token, totalShares);
    }

    /// @dev Called by token on primary purchase. Updates position + reward debt.
    function recordPurchase(address buyer, uint256 propertyId, uint256 shares) external onlyToken(propertyId) {
        require(buyer != address(0), "bad buyer");
        require(shares > 0, "shares=0");
        Position storage p = positions[propertyId][buyer];
        // Increase debt by accPerShare * addedShares (keeps pending invariant)
        p.rewardDebt += uint160((shares * accPerShare[propertyId]) / ACC_SCALE);
        p.shares += uint96(shares);
        emit PurchaseRecorded(buyer, propertyId, shares);
    }

    /// @dev Called by token for secondary trade transfers.
    function recordTransfer(address from, address to, uint256 propertyId, uint256 shares) external onlyToken(propertyId) {
        require(from != address(0) && to != address(0), "zero addr");
        require(shares > 0, "shares=0");

        Position storage pf = positions[propertyId][from];
        require(pf.shares >= shares, "insufficient");

        Position storage pt = positions[propertyId][to];

        // Adjust reward debts against current accPerShare to preserve pending fairness
        uint256 aps = accPerShare[propertyId];
        uint256 debtDelta = (shares * aps) / ACC_SCALE;

        pf.shares -= uint96(shares);
        pf.rewardDebt -= uint160(debtDelta);

        pt.rewardDebt += uint160(debtDelta);
        pt.shares += uint96(shares);

        emit TransferRecorded(from, to, propertyId, shares);
    }

    /// @notice Admin declares a dividend by sending ETH.
    function declareDividend(uint256 propertyId) external payable onlyOwner {
        require(tokenByProperty[propertyId] != address(0), "unknown prop");
        require(msg.value > 0, "no funds");
        uint256 supply = totalSharesByProperty[propertyId];
        require(supply > 0, "no supply");
        accPerShare[propertyId] += (msg.value * ACC_SCALE) / supply;
        emit DividendDeclared(propertyId, msg.value, accPerShare[propertyId]);
    }

    /// @notice Property owner declares a dividend if they hold ≥50% of total shares
    function declareDividendByOwner(uint256 propertyId) external payable {
        require(tokenByProperty[propertyId] != address(0), "unknown prop");
        require(msg.value > 0, "no funds");

        // Check caller's share
        uint256 callerShares = positions[propertyId][msg.sender].shares;
        uint256 totalShares = totalSharesByProperty[propertyId];
        require(totalShares > 0, "no supply");
        require(callerShares * 2 >= totalShares, "need >=50% shares to declare dividend");

        // Update accPerShare
        accPerShare[propertyId] += (msg.value * ACC_SCALE) / totalShares;

        emit DividendDeclared(propertyId, msg.value, accPerShare[propertyId]);
    }

    /// @notice Claim accumulated dividends for a property.
    function claimDividend(uint256 propertyId) external {
        uint256 amount = pendingDividend(propertyId, msg.sender);
        require(amount > 0, "nothing to claim");

        // set rewardDebt to current accrued baseline
        Position storage p = positions[propertyId][msg.sender];
        p.rewardDebt = uint160((uint256(p.shares) * accPerShare[propertyId]) / ACC_SCALE);

        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        require(ok, "claim failed");
        emit DividendClaimed(propertyId, msg.sender, amount);
    }

    // --- admin utils ---
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "zero");
        owner = newOwner;
    }

    receive() external payable {}
}
