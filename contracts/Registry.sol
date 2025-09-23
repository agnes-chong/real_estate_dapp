// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Simple address registry keyed by string names
/// @notice Owner can set single or batch; used for wiring addresses in the dApp.
contract Registry {
    address public owner;
    mapping(bytes32 => address) private addr;

    event Set(string indexed name, address indexed value);
    event OwnershipTransferred(address indexed prev, address indexed next);

    constructor() { owner = msg.sender; }

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "zero");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function _key(string memory name) internal pure returns (bytes32) {
        return keccak256(bytes(name));
    }

    function set(string calldata name, address value) external onlyOwner {
        require(value != address(0), "zero");
        addr[_key(name)] = value;
        emit Set(name, value);
    }

    function batchSet(string[] calldata names, address[] calldata values) external onlyOwner {
        require(names.length == values.length, "len mismatch");
        for (uint256 i = 0; i < names.length; i++) {
            require(values[i] != address(0), "zero");
            addr[_key(names[i])] = values[i];
            emit Set(names[i], values[i]);
        }
    }

    function get(string calldata name) external view returns (address) {
        return addr[_key(name)];
    }
}
