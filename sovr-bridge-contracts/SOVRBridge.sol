// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title SOVRBridge - Production Ready with Real Uniswap V3 Integration
 * @dev Bridge contract for converting SOVR tokens to ETH via Uniswap V3 on Base Network
 */

interface ISwapRouter {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 deadline;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    function exactInputSingle(ExactInputSingleParams calldata params)
        external
        payable
        returns (uint256 amountOut);
}

interface IWETH {
    function deposit() external payable;
    function withdraw(uint256) external;
    function approve(address guy, uint256 wad) external returns (bool);
    function balanceOf(address) external view returns (uint256);
}

contract SOVRBridge is Ownable, Pausable, ReentrancyGuard {
    
    // SOVR token contract address on Base
    address public immutable SOVR_TOKEN;
    
    // Uniswap V3 Router address on Base Network
    address public constant UNISWAP_V3_ROUTER = 0x2626664c2603336E57B271c5C0b26F421741e481;
    
    // WETH address on Base
    address public constant WETH = 0x4200000000000000000000000000000000000006;
    
    // Default fee tier for SOVR/WETH pool (0.3%)
    uint24 public swapFeeTier = 3000;
    
    // Monthly conversion limits and tracking
    uint256 public monthlyConversionLimit = 10000 * 10**18;
    uint256 public currentMonthConversions;
    uint256 public lastResetTimestamp;
    
    // Per-transaction limits
    uint256 public constant MIN_CONVERSION_AMOUNT = 100 * 10**18;
    uint256 public constant MAX_SINGLE_CONVERSION = 12000 * 10**18;
    
    // Authorized keepers for automatic conversions
    mapping(address => bool) public authorizedKeepers;
    
    // Conversion tracking
    struct Conversion {
        address user;
        uint256 sovrAmount;
        uint256 ethAmount;
        uint256 timestamp;
        bytes32 txHash;
    }
    
    Conversion[] public conversions;
    mapping(address => uint256[]) public userConversions;
    
    // Events
    event ConversionExecuted(
        address indexed user,
        uint256 sovrAmount,
        uint256 ethReceived,
        uint256 timestamp
    );
    
    event KeeperUpdated(address indexed keeper, bool status);
    event MonthlyLimitUpdated(uint256 newLimit);
    event SwapFeeTierUpdated(uint24 newFeeTier);
    event EmergencyWithdrawal(address indexed token, uint256 amount);
    
    constructor(address _sovrToken) Ownable(msg.sender) {
        require(_sovrToken != address(0), "Invalid SOVR token address");
        SOVR_TOKEN = _sovrToken;
        lastResetTimestamp = block.timestamp;
    }
    
    /**
     * @dev Convert SOVR tokens to ETH via Uniswap V3 - REAL IMPLEMENTATION
     */
    function convertSOVRToETH(
        uint256 sovrAmount,
        uint256 minEthAmount,
        uint256 deadline
    ) external nonReentrant whenNotPaused returns (uint256 ethReceived) {
        require(sovrAmount >= MIN_CONVERSION_AMOUNT, "Amount too small");
        require(sovrAmount <= MAX_SINGLE_CONVERSION, "Amount exceeds max");
        require(deadline >= block.timestamp, "Deadline passed");
        
        if (block.timestamp >= lastResetTimestamp + 30 days) {
            currentMonthConversions = 0;
            lastResetTimestamp = block.timestamp;
        }
        
        require(
            currentMonthConversions + sovrAmount <= monthlyConversionLimit,
            "Monthly limit exceeded"
        );
        
        require(
            IERC20(SOVR_TOKEN).transferFrom(msg.sender, address(this), sovrAmount),
            "SOVR transfer failed"
        );
        
        require(
            IERC20(SOVR_TOKEN).approve(UNISWAP_V3_ROUTER, sovrAmount),
            "Approval failed"
        );
        
        // REAL UNISWAP V3 SWAP
        ISwapRouter.ExactInputSingleParams memory params = ISwapRouter.ExactInputSingleParams({
            tokenIn: SOVR_TOKEN,
            tokenOut: WETH,
            fee: swapFeeTier,
            recipient: address(this),
            deadline: deadline,
            amountIn: sovrAmount,
            amountOutMinimum: minEthAmount,
            sqrtPriceLimitX96: 0
        });
        
        uint256 wethReceived = ISwapRouter(UNISWAP_V3_ROUTER).exactInputSingle(params);
        require(wethReceived >= minEthAmount, "Insufficient output amount");
        
        IWETH(WETH).withdraw(wethReceived);
        ethReceived = wethReceived;
        
        (bool success, ) = msg.sender.call{value: ethReceived}("");
        require(success, "ETH transfer failed");
        
        currentMonthConversions += sovrAmount;
        
        bytes32 txHash = keccak256(abi.encodePacked(
            msg.sender, sovrAmount, ethReceived, block.timestamp
        ));
        
        conversions.push(Conversion({
            user: msg.sender,
            sovrAmount: sovrAmount,
            ethAmount: ethReceived,
            timestamp: block.timestamp,
            txHash: txHash
        }));
        
        userConversions[msg.sender].push(conversions.length - 1);
        
        emit ConversionExecuted(msg.sender, sovrAmount, ethReceived, block.timestamp);
        
        return ethReceived;
    }
    
    /**
     * @dev Convert on behalf of user (keeper function)
     */
    function convertForUser(
        address user,
        uint256 sovrAmount,
        uint256 minEthAmount,
        uint256 deadline
    ) external nonReentrant whenNotPaused returns (uint256 ethReceived) {
        require(authorizedKeepers[msg.sender], "Not authorized keeper");
        require(user != address(0), "Invalid user");
        require(sovrAmount >= MIN_CONVERSION_AMOUNT, "Amount too small");
        require(sovrAmount <= MAX_SINGLE_CONVERSION, "Amount exceeds max");
        require(deadline >= block.timestamp, "Deadline passed");
        
        if (block.timestamp >= lastResetTimestamp + 30 days) {
            currentMonthConversions = 0;
            lastResetTimestamp = block.timestamp;
        }
        
        require(
            currentMonthConversions + sovrAmount <= monthlyConversionLimit,
            "Monthly limit exceeded"
        );
        
        require(
            IERC20(SOVR_TOKEN).transferFrom(user, address(this), sovrAmount),
            "SOVR transfer failed"
        );
        
        require(
            IERC20(SOVR_TOKEN).approve(UNISWAP_V3_ROUTER, sovrAmount),
            "Approval failed"
        );
        
        ISwapRouter.ExactInputSingleParams memory params = ISwapRouter.ExactInputSingleParams({
            tokenIn: SOVR_TOKEN,
            tokenOut: WETH,
            fee: swapFeeTier,
            recipient: address(this),
            deadline: deadline,
            amountIn: sovrAmount,
            amountOutMinimum: minEthAmount,
            sqrtPriceLimitX96: 0
        });
        
        uint256 wethReceived = ISwapRouter(UNISWAP_V3_ROUTER).exactInputSingle(params);
        require(wethReceived >= minEthAmount, "Insufficient output");
        
        IWETH(WETH).withdraw(wethReceived);
        ethReceived = wethReceived;
        
        (bool success, ) = user.call{value: ethReceived}("");
        require(success, "ETH transfer failed");
        
        currentMonthConversions += sovrAmount;
        
        conversions.push(Conversion({
            user: user,
            sovrAmount: sovrAmount,
            ethAmount: ethReceived,
            timestamp: block.timestamp,
            txHash: keccak256(abi.encodePacked(user, sovrAmount, ethReceived, block.timestamp))
        }));
        
        userConversions[user].push(conversions.length - 1);
        
        emit ConversionExecuted(user, sovrAmount, ethReceived, block.timestamp);
        
        return ethReceived;
    }
    
    function getUserConversions(address user) external view returns (Conversion[] memory) {
        uint256[] memory indices = userConversions[user];
        Conversion[] memory userHistory = new Conversion[](indices.length);
        for (uint256 i = 0; i < indices.length; i++) {
            userHistory[i] = conversions[indices[i]];
        }
        return userHistory;
    }
    
    function getTotalConversions() external view returns (uint256) {
        return conversions.length;
    }
    
    function updateMonthlyLimit(uint256 newLimit) external onlyOwner {
        require(newLimit > 0, "Invalid limit");
        monthlyConversionLimit = newLimit;
        emit MonthlyLimitUpdated(newLimit);
    }
    
    function updateSwapFeeTier(uint24 newFeeTier) external onlyOwner {
        require(newFeeTier == 500 || newFeeTier == 3000 || newFeeTier == 10000, "Invalid fee");
        swapFeeTier = newFeeTier;
        emit SwapFeeTierUpdated(newFeeTier);
    }
    
    function setAuthorizedKeeper(address keeper, bool status) external onlyOwner {
        authorizedKeepers[keeper] = status;
        emit KeeperUpdated(keeper, status);
    }
    
    function pause() external onlyOwner {
        _pause();
    }
    
    function unpause() external onlyOwner {
        _unpause();
    }
    
    function emergencyWithdraw(address token) external onlyOwner {
        if (token == address(0)) {
            uint256 balance = address(this).balance;
            (bool success, ) = owner().call{value: balance}("");
            require(success, "ETH withdrawal failed");
            emit EmergencyWithdrawal(address(0), balance);
        } else {
            uint256 balance = IERC20(token).balanceOf(address(this));
            require(IERC20(token).transfer(owner(), balance), "Token withdrawal failed");
            emit EmergencyWithdrawal(token, balance);
        }
    }
    
    function getRemainingMonthlyCapacity() external view returns (uint256) {
        if (block.timestamp >= lastResetTimestamp + 30 days) {
            return monthlyConversionLimit;
        }
        return monthlyConversionLimit - currentMonthConversions;
    }
    
    receive() external payable {}
}
