// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IDividendManager {
    function registerProperty(uint256 propertyId, uint256 totalShares, address token) external;
    function recordPurchase(address buyer, uint256 propertyId, uint256 shares) external;
}

contract RealEstateToken {
    struct Property {
        string name;
        string location;
        uint256 price;         // wei per share
        uint256 totalShares;
        uint256 availableShares;
    }

    IDividendManager public dividendManager;
    mapping(uint256 => Property) public properties;
    uint256 public propertyCount;

    event PropertyCreated(
        uint256 indexed propertyId,
        string name,
        string location,
        uint256 price,
        uint256 totalShares
    );

    event SharesPurchased(
        address indexed buyer,
        uint256 indexed propertyId,
        uint256 shares,
        uint256 amountPaid
    );

    constructor(address _dividendManager) {
        require(_dividendManager != address(0), "Invalid dividend manager");
        dividendManager = IDividendManager(_dividendManager);
    }

    // matches your ABI
    function createProperty(
        string memory _name,
        string memory _location,
        uint256 _price,
        uint256 _totalShares
    ) external {
        require(bytes(_name).length > 0, "name");
        require(bytes(_location).length > 0, "location");
        require(_price > 0, "price");
        require(_totalShares > 0, "shares");

        uint256 id = ++propertyCount;
        properties[id] = Property({
            name: _name,
            location: _location,
            price: _price,
            totalShares: _totalShares,
            availableShares: _totalShares
        });

        // exact signature the manager exposes
        dividendManager.registerProperty(id, _totalShares, address(this));

        emit PropertyCreated(id, _name, _location, _price, _totalShares);
    }

    // matches your ABI
    function buyShares(uint256 _propertyId, uint256 _shares) external payable {
        Property storage p = properties[_propertyId];
        require(_shares > 0, "shares=0");
        require(_shares <= p.availableShares, "insufficient");
        uint256 cost = p.price * _shares;
        require(msg.value == cost, "incorrect ETH sent");

        p.availableShares -= _shares;

        // exact signature the manager exposes
        dividendManager.recordPurchase(msg.sender, _propertyId, _shares);

        emit SharesPurchased(msg.sender, _propertyId, _shares, cost);
    }

    // optional view to match your artifact layout
    function getPropertyDetails(uint256 _propertyId)
        external
        view
        returns (string memory, string memory, uint256, uint256, uint256)
    {
        Property storage p = properties[_propertyId];
        return (p.name, p.location, p.price, p.totalShares, p.availableShares);
    }
}
