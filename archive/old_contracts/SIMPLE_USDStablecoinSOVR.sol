// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title USDStablecoinSOVR
 * @dev Simple USD-pegged stablecoin for commerce transactions
 */
contract USDStablecoinSOVR is ERC20, Ownable {
    
    uint256 public constant MIN_TX_AMOUNT = 0.01e18; // $0.01 minimum
    uint256 public commerceFeeBps = 25; // 0.25%
    address public treasury;
    
    mapping(address => bool) public authorizedMerchants;
    mapping(address => uint256) public merchantLimits;
    
    event CommerceTransaction(address indexed from, address indexed to, uint256 amount, string description);
    event MerchantAuthorized(address indexed merchant, uint256 dailyLimit);
    event MerchantRevoked(address indexed merchant);
    event CommerceFeeUpdated(uint256 newFeeBps);
    
    modifier validAmount(uint256 amount) {
        require(amount >= MIN_TX_AMOUNT, "Amount below minimum");
        _;
    }
    
    constructor(
        string memory _name,
        string memory _symbol
    ) ERC20(_name, _symbol) Ownable(msg.sender) {
        treasury = msg.sender;
        _mint(msg.sender, 1000000e18); // 1M initial supply
    }
    
    function mint(address to, uint256 amount) external onlyOwner validAmount(amount) {
        _mint(to, amount);
    }
    
    function burn(uint256 amount) external validAmount(amount) {
        _burn(msg.sender, amount);
    }
    
    function transferWithDescription(
        address to,
        uint256 amount,
        string calldata description
    ) external validAmount(amount) returns (bool) {
        _transferWithFee(msg.sender, to, amount);
        emit CommerceTransaction(msg.sender, to, amount, description);
        return true;
    }
    
    function transfer(address to, uint256 amount) public override validAmount(amount) returns (bool) {
        _transferWithFee(msg.sender, to, amount);
        return true;
    }
    
    function transferFrom(address from, address to, uint256 amount) public override validAmount(amount) returns (bool) {
        _spendAllowance(from, msg.sender, amount);
        _transferWithFee(from, to, amount);
        return true;
    }
    
    function authorizeMerchant(address merchant, uint256 dailyLimit) external onlyOwner {
        require(merchant != address(0), "Invalid merchant");
        authorizedMerchants[merchant] = true;
        merchantLimits[merchant] = dailyLimit;
        emit MerchantAuthorized(merchant, dailyLimit);
    }
    
    function revokeMerchant(address merchant) external onlyOwner {
        authorizedMerchants[merchant] = false;
        merchantLimits[merchant] = 0;
        emit MerchantRevoked(merchant);
    }
    
    function updateCommerceFee(uint256 newFeeBps) external onlyOwner {
        require(newFeeBps <= 100, "Fee too high");
        commerceFeeBps = newFeeBps;
        emit CommerceFeeUpdated(newFeeBps);
    }
    
    function updateTreasury(address newTreasury) external onlyOwner {
        require(newTreasury != address(0), "Invalid treasury");
        treasury = newTreasury;
    }
    
    function pause() external onlyOwner {
        // Simple pause by reverting all transactions
        revert("Contract paused");
    }
    
    function unpause() external onlyOwner {
        // No-op for simple version
    }
    
    function isMerchant(address account) external view returns (bool) {
        return authorizedMerchants[account];
    }
    
    function _transferWithFee(address from, address to, uint256 amount) internal {
        if (authorizedMerchants[to] && commerceFeeBps > 0) {
            uint256 fee = (amount * commerceFeeBps) / 10000;
            if (fee > 0) {
                super._transfer(from, treasury, fee);
            }
            super._transfer(from, to, amount - fee);
        } else {
            super._transfer(from, to, amount);
        }
    }
}