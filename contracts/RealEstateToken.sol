// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Minimal interface to DividendManager used by this token.
interface IDividendManager {
    function registerProperty(uint256 propertyId, uint256 totalShares, address token) external;
    function recordPurchase(address buyer, uint256 propertyId, uint256 shares) external;
    function recordTransfer(address from, address to, uint256 propertyId, uint256 shares) external;
    function balanceOf(uint256 propertyId, address user) external view returns (uint256);
}

contract RealEstateToken {
    // --- ownership / control ---
    address public owner;
    modifier onlyOwner() { require(msg.sender == owner, "not owner"); _; }

    bool public paused;
    modifier whenNotPaused() { require(!paused, "paused"); _; }

    // --- reentrancy guard ---
    uint256 private locked = 1;
    modifier nonReentrant() {
        require(locked == 1, "reentrancy");
        locked = 2;
        _;
        locked = 1;
    }

    // --- property model (variable packing: pack ints before strings) ---
    struct Property {
        uint96  totalShares;
        uint96  availableShares;
        uint128 price;        // wei per share
        string  name;
        string  location;
    }

    IDividendManager public immutable dividendManager;

    mapping(uint256 => Property) public properties;
    uint256 public propertyCount;

    // --- basic market (secondary) ---
    struct Listing {
        address seller;        // 160 bits
        uint96  shares;        // 96 bits
        uint128 pricePerShare; // 128 bits
        bool    active;        // 8 bits (new slot w/ padding)
    }
    mapping(uint256 => mapping(uint256 => Listing)) public listings; // propertyId => listingId => Listing
    mapping(uint256 => uint256) public listingCount;                 // propertyId => next id

    // view helper for UI (returns id + fields)
    struct ListingView {
        uint256 id;
        address seller;
        uint256 amount;
        uint256 pricePerShare;
        bool    active;
    }

    // --- events ---
    event PropertyCreated(uint256 indexed propertyId, string name, string location, uint256 price, uint256 totalShares);
    event SharesPurchased(address indexed buyer, uint256 indexed propertyId, uint256 shares, uint256 amountPaid);
    event Listed(address indexed seller, uint256 indexed propertyId, uint256 listingId, uint256 shares, uint256 pricePerShare);
    event ListingCanceled(address indexed seller, uint256 indexed propertyId, uint256 listingId);
    event BoughtFromListing(address indexed buyer, uint256 indexed propertyId, uint256 listingId, uint256 shares, uint256 paid);
    event Paused();
    event Unpaused();
    event Withdrawn(address indexed to, uint256 amount);

    constructor(address _dividendManager) {
        require(_dividendManager != address(0), "bad mgr");
        owner = msg.sender;
        dividendManager = IDividendManager(_dividendManager);
    }

    // --- admin ---
    function pause() external onlyOwner { paused = true; emit Paused(); }
    function unpause() external onlyOwner { paused = false; emit Unpaused(); }

    /// @notice Create a new property (primary issuance stays in this contract; users buy with ETH).
    function createProperty(
        string memory _name,
        string memory _location,
        uint256 _price,
        uint256 _totalShares
    ) external onlyOwner {
        require(bytes(_name).length > 0, "name");
        require(bytes(_location).length > 0, "location");
        require(_price > 0 && _totalShares > 0, "bad args");

        uint256 id = ++propertyCount;
        properties[id] = Property({
            totalShares:     uint96(_totalShares),
            availableShares: uint96(_totalShares),
            price:           uint128(_price),
            name:            _name,
            location:        _location
        });

        // token self-registers (DividendManager checks msg.sender == token)
        dividendManager.registerProperty(id, _totalShares, address(this));
        emit PropertyCreated(id, _name, _location, _price, _totalShares);
    }

    /// @notice Primary purchase of shares from the issuer (this contract).
    function buyShares(uint256 propertyId, uint256 shares) external payable whenNotPaused {
        Property storage p = properties[propertyId];
        require(shares > 0 && shares <= p.availableShares, "insufficient");
        uint256 cost = uint256(p.price) * shares;
        require(msg.value == cost, "incorrect ETH");

        p.availableShares -= uint96(shares);

        dividendManager.recordPurchase(msg.sender, propertyId, shares);
        emit SharesPurchased(msg.sender, propertyId, shares, cost);
        // ETH remains here as issuer proceeds; owner can withdraw.
    }

    // --- minimal secondary market ---
    function listShares(uint256 propertyId, uint256 shares, uint256 pricePerShare) external whenNotPaused {
        require(shares > 0 && pricePerShare > 0, "bad args");
        // Check seller holds enough via manager (no escrow; verified at sell time too)
        require(dividendManager.balanceOf(propertyId, msg.sender) >= shares, "not enough shares");

        uint256 lid = ++listingCount[propertyId];
        listings[propertyId][lid] = Listing({
            seller: msg.sender,
            shares: uint96(shares),
            pricePerShare: uint128(pricePerShare),
            active: true
        });
        emit Listed(msg.sender, propertyId, lid, shares, pricePerShare);
    }

    function cancelListing(uint256 propertyId, uint256 lid) external {
        Listing storage L = listings[propertyId][lid];
        require(L.active, "not active");
        require(L.seller == msg.sender, "not seller");
        L.active = false;
        emit ListingCanceled(msg.sender, propertyId, lid);
    }

    function buyFromListing(uint256 propertyId, uint256 lid, uint256 shares)
        external
        payable
        whenNotPaused
        nonReentrant
    {
        Listing storage L = listings[propertyId][lid];
        require(L.active && shares > 0 && shares <= L.shares, "bad listing");

        uint256 cost = uint256(L.pricePerShare) * shares;
        require(msg.value == cost, "incorrect ETH");

        // Move position at the manager; becomes single source of truth
        dividendManager.recordTransfer(L.seller, msg.sender, propertyId, shares);

        L.shares -= uint96(shares);
        if (L.shares == 0) L.active = false;

        (bool ok, ) = payable(L.seller).call{value: cost}("");
        require(ok, "payout failed");

        emit BoughtFromListing(msg.sender, propertyId, lid, shares, cost);
    }

    // --- views & utils ---
    function getPropertyDetails(uint256 propertyId)
        external
        view
        returns (string memory, string memory, uint256, uint256, uint256)
    {
        Property storage p = properties[propertyId];
        return (p.name, p.location, uint256(p.price), uint256(p.totalShares), uint256(p.availableShares));
    }

    /// @notice Orderbook snapshot for a property (active listings only).
    function getOrderBook(uint256 propertyId) external view returns (ListingView[] memory out) {
        uint256 n = listingCount[propertyId];
        uint256 cnt;
        for (uint256 i = 1; i <= n; i++) {
            if (listings[propertyId][i].active) cnt++;
        }
        out = new ListingView[](cnt);
        uint256 k;
        for (uint256 i = 1; i <= n; i++) {
            Listing storage L = listings[propertyId][i];
            if (L.active) {
                out[k++] = ListingView({
                    id: i,
                    seller: L.seller,
                    amount: L.shares,
                    pricePerShare: L.pricePerShare,
                    active: true
                });
            }
        }
    }

    function withdraw(address payable to, uint256 amount) external onlyOwner nonReentrant {
        require(to != address(0), "zero");
        (bool ok, ) = to.call{value: amount}("");
        require(ok, "withdraw failed");
        emit Withdrawn(to, amount);
    }

    function pauseStatus() external view returns (bool) { return paused; }

    receive() external payable {}
}
