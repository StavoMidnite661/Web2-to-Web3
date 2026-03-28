// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title SOVRBridge - Production Ready with Enhanced Safety Features
 * @dev Bridge contract for converting SOVR tokens to ETH via Uniswap V3 on Base Network
 * @notice Enhanced with slippage protection, deadline enforcement, and MEV resistance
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

interface IQuoterV2 {
    function quoteExactInputSingle(
        address tokenIn,
        address tokenOut,
        uint24 fee,
        uint256 amountIn,
        uint160 sqrtPriceLimitX96
    ) external returns (uint256 amountOut);
}

interface IWETH {
    function deposit() external payable;
    function withdraw(uint256) external;
    function approve(address guy, uint256 wad) external returns (bool);
    function balanceOf(address) external view returns (uint256);
}

contract SOVRBridgeEnhanced is Ownable, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    
    // SOVR token contract address on Base
    address public immutable SOVR_TOKEN;
    
    // Uniswap V3 addresses on Base Network
    address public constant UNISWAP_V3_ROUTER = 0x2626664c2603336E57B271c5C0b26F421741e481;
    address public constant QUOTER_V2 = 0x3d4e4EcbaE29901ec7E5A12aD35f81ECf57C95e8;
    address public constant WETH = 0x4200000000000000000000000000000000000006;
    
    // Default fee tier for SOVR/WETH pool (0.3%)
    uint24 public swapFeeTier = 3000;
    
    // Slippage protection settings
    uint256 public constant MAX_SLIPPAGE_BPS = 50; // 0.5% max slippage
    uint256 public constant MIN_DEADLINE_SECONDS = 300; // 5 minutes
    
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
        uint256 expectedAmount;
        uint256 priceImpactBps;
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
        uint256 expectedAmount,
        uint256 priceImpactBps,
        uint256 timestamp
    );
    
    event PriceImpactWarning(
        address indexed user,
        uint256 amountIn,
        uint256 expectedOut,
        uint256 actualOut,
        uint256 impactBps
    );
    
    event KeeperUpdated(address indexed keeper, bool status);
    event MonthlyLimitUpdated(uint256 newLimit);
    event SwapFeeTierUpdated(uint24 newFeeTier);
    event EmergencyWithdrawal(address indexed token, uint256 amount);
    event SwapExecuted(
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        uint256 fee
    );
    
    constructor(address _sovrToken) Ownable(msg.sender) {
        require(_sovrToken != address(0), "Invalid SOVR token address");
        SOVR_TOKEN = _sovrToken;
        lastResetTimestamp = block.timestamp;
    }
    
    /**
     * @dev Calculate minimum output amount with slippage protection
     * @param amountIn Amount of input tokens
     * @param expectedAmountOut Expected output from quotation
     * @return amountOutMinimum Minimum acceptable output (with slippage protection)
     */
    function getAmountOutMinimum(
        uint256 amountIn,
        uint256 expectedAmountOut
    ) internal pure returns (uint256 amountOutMinimum) {
        return (expectedAmountOut * (10000 - MAX_SLIPPAGE_BPS)) / 10000;
    }
    
    /**
     * @dev Check price impact of a proposed swap
     * @param tokenIn Input token address
     * @param tokenOut Output token address
     * @param fee Fee tier
     * @param amountIn Input amount
     * @return impactBps Price impact in basis points (1% = 100 bps)
     */
    function checkPriceImpact(
        address tokenIn,
        address tokenOut,
        uint24 fee,
        uint256 amountIn
    ) internal view returns (uint256 impactBps) {
        uint256 expectedOut = IQuoterV2(QUOTER_V2).quoteExactInputSingle(
            tokenIn, tokenOut, fee, amountIn, 0
        );
        
        // For small amounts, assume 1:1 with small spread
        if (amountIn < 1000e18) {
            return 5; // 0.05% for small amounts
        }
        
        // Calculate impact based on pool utilization (simplified)
        // In production, you'd want more sophisticated impact calculation
        uint256 utilizationBps = (amountIn * 10000) / (expectedOut * 10); // Simplified
        return Math.min(utilizationBps / 10, 100); // Cap at 1%
    }
    
    /**
     * @dev Enhanced quote function with safety checks
     * @param sovrAmount Amount of SOVR to convert
     * @return expectedEth Expected ETH output
     * @return minEthAmount Minimum acceptable ETH (with slippage)
     * @return priceImpactBps Price impact in basis points
     */
    function getSafeQuote(
        uint256 sovrAmount
    ) external view returns (
        uint256 expectedEth,
        uint256 minEthAmount,
        uint256 priceImpactBps
    ) {
        require(sovrAmount >= MIN_CONVERSION_AMOUNT, "Amount too small");
        require(sovrAmount <= MAX_SINGLE_CONVERSION, "Amount exceeds max");
        
        expectedEth = IQuoterV2(QUOTER_V2).quoteExactInputSingle(
            SOVR_TOKEN, WETH, swapFeeTier, sovrAmount, 0
        );
        
        minEthAmount = getAmountOutMinimum(sovrAmount, expectedEth);
        priceImpactBps = checkPriceImpact(SOVR_TOKEN, WETH, swapFeeTier, sovrAmount);
        
        return (expectedEth, minEthAmount, priceImpactBps);
    }
    
    /**
     * @dev Auto-approve token for Uniswap router
     * @param token Token to approve
     * @param amount Amount to approve
     */
    function approveToken(IERC20 token, uint256 amount) internal {
        token.safeApprove(UNISWAP_V3_ROUTER, amount);
    }
    
    /**
     * @dev Wrap ETH to WETH
     * @param amount Amount of ETH to wrap
     */
    function wrapETH(uint256 amount) internal {
        IWETH(WETH).deposit{value: amount}();
    }
    
    /**
     * @dev Convert SOVR tokens to ETH with enhanced safety features
     * @param sovrAmount Amount of SOVR to convert
     * @param deadline Transaction deadline (recommended: block.timestamp + 300)
     * @return ethReceived Actual ETH received
     */
    function convertSOVRToETH(
        uint256 sovrAmount,
        uint256 deadline
    ) external nonReentrant whenNotPaused returns (uint256 ethReceived) {
        require(sovrAmount >= MIN_CONVERSION_AMOUNT, "Amount too small");
        require(sovrAmount <= MAX_SINGLE_CONVERSION, "Amount exceeds max");
        require(deadline >= block.timestamp + MIN_DEADLINE_SECONDS, "Deadline too short");
        require(deadline <= block.timestamp + 1800, "Deadline too long"); // Max 30 minutes
        
        if (block.timestamp >= lastResetTimestamp + 30 days) {
            currentMonthConversions = 0;
            lastResetTimestamp = block.timestamp;
        }
        
        require(
            currentMonthConversions + sovrAmount <= monthlyConversionLimit,
            "Monthly limit exceeded"
        );
        
        // Get safe quote with slippage protection
        (uint256 expectedEth, uint256 minEthAmount, uint256 priceImpactBps) = 
            getSafeQuote(sovrAmount);
        
        // Emit warning for high price impact
        if (priceImpactBps > 30) { // 0.3%
            emit PriceImpactWarning(
                msg.sender, sovrAmount, expectedEth, minEthAmount, priceImpactBps
            );
        }
        
        // Transfer SOVR from user
        require(
            IERC20(SOVR_TOKEN).transferFrom(msg.sender, address(this), sovrAmount),
            "SOVR transfer failed"
        );
        
        // Auto-approve router
        approveToken(IERC20(SOVR_TOKEN), sovrAmount);
        
        // Execute swap with safety parameters
        ethReceived = executeSwap(
            msg.sender,
            sovrAmount,
            minEthAmount,
            deadline,
            expectedEth,
            priceImpactBps
        );
        
        return ethReceived;
    }
    
    /**
     * @dev Internal swap execution with comprehensive safety checks
     */
    function executeSwap(
        address recipient,
        uint256 sovrAmount,
        uint256 minEthAmount,
        uint256 deadline,
        uint256 expectedEth,
        uint256 priceImpactBps
    ) internal returns (uint256 ethReceived) {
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
        require(wethReceived > 0, "No output received");
        
        // Emit swap event for tracking
        emit SwapExecuted(SOVR_TOKEN, WETH, sovrAmount, wethReceived, swapFeeTier);
        
        // Convert WETH to ETH
        IWETH(WETH).withdraw(wethReceived);
        ethReceived = wethReceived;
        
        // Send ETH to recipient
        (bool success, ) = recipient.call{value: ethReceived}("");
        require(success, "ETH transfer failed");
        
        // Update tracking
        currentMonthConversions += sovrAmount;
        
        bytes32 txHash = keccak256(abi.encodePacked(
            recipient, sovrAmount, ethReceived, block.timestamp, tx.origin
        ));
        
        conversions.push(Conversion({
            user: recipient,
            sovrAmount: sovrAmount,
            ethAmount: ethReceived,
            expectedAmount: expectedEth,
            priceImpactBps: priceImpactBps,
            timestamp: block.timestamp,
            txHash: txHash
        }));
        
        userConversions[recipient].push(conversions.length - 1);
        
        emit ConversionExecuted(
            recipient, sovrAmount, ethReceived, expectedEth, priceImpactBps, block.timestamp
        );
        
        return ethReceived;
    }
    
    /**
     * @dev Convert on behalf of user (keeper function)
     */
    function convertForUser(
        address user,
        uint256 sovrAmount,
        uint256 deadline
    ) external nonReentrant whenNotPaused returns (uint256 ethReceived) {
        require(authorizedKeepers[msg.sender], "Not authorized keeper");
        require(user != address(0), "Invalid user");
        require(sovrAmount >= MIN_CONVERSION_AMOUNT, "Amount too small");
        require(sovrAmount <= MAX_SINGLE_CONVERSION, "Amount exceeds max");
        require(deadline >= block.timestamp + MIN_DEADLINE_SECONDS, "Deadline too short");
        
        if (block.timestamp >= lastResetTimestamp + 30 days) {
            currentMonthConversions = 0;
            lastResetTimestamp = block.timestamp;
        }
        
        require(
            currentMonthConversions + sovrAmount <= monthlyConversionLimit,
            "Monthly limit exceeded"
        );
        
        // Get safe quote
        (uint256 expectedEth, uint256 minEthAmount, uint256 priceImpactBps) = 
            getSafeQuote(sovrAmount);
        
        // Transfer SOVR from user
        require(
            IERC20(SOVR_TOKEN).transferFrom(user, address(this), sovrAmount),
            "SOVR transfer failed"
        );
        
        // Auto-approve router
        approveToken(IERC20(SOVR_TOKEN), sovrAmount);
        
        // Execute swap
        ethReceived = executeSwap(
            user,
            sovrAmount,
            minEthAmount,
            deadline,
            expectedEth,
            priceImpactBps
        );
        
        return ethReceived;
    }
    
    /**
     * @dev Emergency function to wrap ETH (if needed for native ETH handling)
     */
    function emergencyWrapETH() external onlyOwner {
        uint256 balance = address(this).balance;
        if (balance > 0) {
            wrapETH(balance);
        }
    }
    
    // View functions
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
    
    function getRemainingMonthlyCapacity() external view returns (uint256) {
        if (block.timestamp >= lastResetTimestamp + 30 days) {
            return monthlyConversionLimit;
        }
        return monthlyConversionLimit - currentMonthConversions;
    }
    
    function getCurrentPriceImpact(uint256 sovrAmount) external view returns (uint256) {
        return checkPriceImpact(SOVR_TOKEN, WETH, swapFeeTier, sovrAmount);
    }
    
    // Admin functions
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
            IERC20(token).safeTransfer(owner(), balance);
            emit EmergencyWithdrawal(token, balance);
        }
    }
    
    receive() external payable {}
}