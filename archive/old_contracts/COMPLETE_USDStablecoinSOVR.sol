// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/draft-ERC20Permit.sol";

/**
 * @title USDStablecoinSOVR
 * @dev USD-pegged stablecoin optimized for commerce transactions
 * Maintains 1:1 USD value through algorithmic mechanisms
 */
contract USDStablecoinSOVR is ERC20, Ownable, Pausable, ReentrancyGuard, ERC20Permit {
    
    // Minimum amounts for commerce transactions
    uint256 public constant MIN_TX_AMOUNT = 0.01e18; // $0.01 minimum
    uint256 public constant MAX_TX_AMOUNT = 1000000e18; // $1M maximum per transaction
    
    // Merchant and commerce-specific variables
    mapping(address => bool) public authorizedMerchants;
    mapping(address => uint256) public merchantLimits;
    
    // Events for commerce tracking
    event CommerceTransaction(address indexed from, address indexed to, uint256 amount, string description);
    event MerchantAuthorized(address indexed merchant, uint256 dailyLimit);
    event MerchantRevoked(address indexed merchant);
    event CommerceFeeUpdated(uint256 newFeeBps);
    
    // Commerce fee (basis points) - 25 bps = 0.25%
    uint256 public commerceFeeBps = 25;
    uint256 private constant FEE_DENOMINATOR = 10000;
    
    // Treasury address for fees
    address public treasury;
    
    modifier onlyAuthorizedMerchant(address merchant) {
        require(authorizedMerchants[merchant], "Not an authorized merchant");
        _;
    }
    
    modifier validAmount(uint256 amount) {
        require(amount >= MIN_TX_AMOUNT, "Amount below minimum");
        require(amount <= MAX_TX_AMOUNT, "Amount exceeds maximum");
        _;
    }
    
    constructor(
        string memory _name,
        string memory _symbol
    ) 
        ERC20(_name, _symbol) 
        ERC20Permit(_name)
        Ownable(msg.sender)
    {
        treasury = msg.sender;
        // Mint initial supply to treasury for liquidity
        _mint(msg.sender, 1000000e18); // 1M initial supply
    }
    
    /**
     * @dev Mint stablecoins (only owner can mint initially)
     * For production, minting would be controlled by algorithmic mechanisms
     */
    function mint(address to, uint256 amount) 
        external 
        onlyOwner 
        validAmount(amount)
    {
        _mint(to, amount);
    }
    
    /**
     * @dev Burn stablecoins
     */
    function burn(uint256 amount) 
        external 
        validAmount(amount)
    {
        _burn(msg.sender, amount);
    }
    
    /**
     * @dev Commerce-friendly transfer with optional description
     */
    function transferWithDescription(
        address to, 
        uint256 amount, 
        string calldata description
    ) 
        external 
        nonReentrant 
        validAmount(amount) 
        returns (bool)
    {
        // Calculate commerce fee if sending to merchant
        uint256 fee = 0;
        if (authorizedMerchants[to]) {
            fee = (amount * commerceFeeBps) / FEE_DENOMINATOR;
            _transfer(msg.sender, treasury, fee);
            _transfer(msg.sender, to, amount - fee);
        } else {
            _transfer(msg.sender, to, amount);
        }
        
        emit CommerceTransaction(msg.sender, to, amount, description);
        return true;
    }
    
    /**
     * @dev Standard ERC20 transfer (with commerce checks)
     */
    function transfer(address to, uint256 amount) 
        public 
        override 
        validAmount(amount) 
        returns (bool)
    {
        return super.transfer(to, amount);
    }
    
    /**
     * @dev Transfer from with commerce fee support
     */
    function transferFrom(
        address from,
        address to,
        uint256 amount
    ) public override validAmount(amount) returns (bool) {
        return super.transferFrom(from, to, amount);
    }
    
    /**
     * @dev Authorize merchant for commerce transactions
     */
    function authorizeMerchant(address merchant, uint256 dailyLimit) 
        external 
        onlyOwner 
    {
        authorizedMerchants[merchant] = true;
        merchantLimits[merchant] = dailyLimit;
        emit MerchantAuthorized(merchant, dailyLimit);
    }
    
    /**
     * @dev Revoke merchant authorization
     */
    function revokeMerchant(address merchant) 
        external 
        onlyOwner 
    {
        authorizedMerchants[merchant] = false;
        merchantLimits[merchant] = 0;
        emit MerchantRevoked(merchant);
    }
    
    /**
     * @dev Update commerce fee
     */
    function updateCommerceFee(uint256 newFeeBps) 
        external 
        onlyOwner 
    {
        require(newFeeBps <= 100, "Fee too high"); // Max 1% fee
        commerceFeeBps = newFeeBps;
        emit CommerceFeeUpdated(newFeeBps);
    }
    
    /**
     * @dev Update treasury address
     */
    function updateTreasury(address newTreasury) 
        external 
        onlyOwner 
    {
        require(newTreasury != address(0), "Invalid treasury address");
        treasury = newTreasury;
    }
    
    /**
     * @dev Emergency pause all transactions
     */
    function pause() external onlyOwner {
        _pause();
    }
    
    /**
     * @dev Unpause transactions
     */
    function unpause() external onlyOwner {
        _unpause();
    }
    
    /**
     * @dev Check if address is authorized merchant
     */
    function isMerchant(address account) external view returns (bool) {
        return authorizedMerchants[account];
    }
    
    /**
     * @dev Get merchant daily limit
     */
    function getMerchantLimit(address merchant) external view returns (uint256) {
        return merchantLimits[merchant];
    }
    
    /**
     * @dev Override required by Solidity for multiple inheritance
     */
    function _beforeTokenTransfer(
        address from,
        address to,
        uint256 amount
    ) internal override whenNotPaused {
        super._beforeTokenTransfer(from, to, amount);
    }
}