// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract DividendManager {
    struct Position { uint256 shares; }

    // propertyId => totalShares
    mapping(uint256 => uint256) public totalSharesByProperty;
    // propertyId => token address
    mapping(uint256 => address) public tokenByProperty;
    // propertyId => (investor => position)
    mapping(uint256 => mapping(address => Position)) public positions;

    event PropertyRegistered(uint256 indexed propertyId, address indexed token, uint256 totalShares);
    event PurchaseRecorded(address indexed buyer, uint256 indexed propertyId, uint256 shares);

    // !!! must match what RealEstateToken calls
    function registerProperty(uint256 propertyId, uint256 totalShares, address token) external {
        require(token != address(0), "bad token");
        require(totalShares > 0, "bad shares");
        require(tokenByProperty[propertyId] == address(0), "already registered");
        tokenByProperty[propertyId] = token;
        totalSharesByProperty[propertyId] = totalShares;
        emit PropertyRegistered(propertyId, token, totalShares);
    }

    // !!! must match what RealEstateToken calls
    function recordPurchase(address buyer, uint256 propertyId, uint256 shares) external {
        require(buyer != address(0), "bad buyer");
        require(tokenByProperty[propertyId] == msg.sender, "only token");
        require(shares > 0, "shares=0");
        positions[propertyId][buyer].shares += shares;
        emit PurchaseRecorded(buyer, propertyId, shares);
    }
}
