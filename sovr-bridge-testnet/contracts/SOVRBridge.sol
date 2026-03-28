// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";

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
    function balanceOf(address) external view returns (uint256);
}

contract SOVRBridgeEnhanced is Ownable, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // --- Immutable/Constant State ---
    address public immutable SOVR_TOKEN;
    address public constant UNISWAP_V3_ROUTER = 0x2626664c2603336E57B271c5C0b26F421741e481;
    address public constant QUOTER_V2 = 0x3d4e4EcbaE29901ec7E5A12aD35f81ECf57C95e8;
    address public constant WETH = 0x4200000000000000000000000000000000000006;
    uint24 public swapFeeTier = 3000; // 0.3% fee tier

    // --- Configurable Parameters ---
    uint256 public monthlyConversionLimit = 10000 * 10**18;
    uint256 public currentMonthConversions;
    uint256 public lastResetTimestamp;

    // --- Limits ---
    uint256 public constant MIN_CONVERSION_AMOUNT = 100 * 10**18;
    uint256 public constant MAX_SINGLE_CONVERSION = 12000 * 10**18;
    uint256 public constant MAX_SLIPPAGE_BPS = 50; // 0.5%
    uint256 public constant MIN_DEADLINE_SECONDS = 300; // 5 minutes
    uint256 public constant MAX_DEADLINE_SECONDS = 1800; // 30 minutes

    // --- State ---
    mapping(address => bool) public authorizedKeepers;
    Conversion[] public conversions;
    mapping(address => uint256[]) public userConversions;

    // --- Events ---
    event ConversionExecuted(
        address indexed user,
        uint256 sovrAmount,
        uint256 ethReceived,
        uint256 expectedAmount,
        uint256 priceImpactBps,
        uint256 timestamp
    );
    event PriceImpactWarning(uint256 impactBps);
    event KeeperUpdated(address indexed keeper, bool status);
    event MonthlyLimitUpdated(uint256 newLimit);
    event SwapFeeTierUpdated(uint24 newFeeTier);
    event EmergencyWithdrawal(address indexed token, uint256 amount);

    struct Conversion {
        address user;
        uint256 sovrAmount;
        uint256 ethAmount;
        uint256 expectedAmount;
        uint256 priceImpactBps;
        uint256 timestamp;
        bytes32 txHash;
    }

    constructor(address _sovrToken) Ownable(msg.sender) {
        require(_sovrToken != address(0), "SOVRBridge: Invalid SOVR token");
        SOVR_TOKEN = _sovrToken;
        lastResetTimestamp = block.timestamp;
    }

    // --- Core Logic ---
    function convertSOVRToETH(
        uint256 sovrAmount,
        uint256 deadline
    ) external nonReentrant whenNotPaused returns (uint256 ethReceived) {
        _validateConversion(sovrAmount, deadline);
        _checkMonthlyLimit(sovrAmount);

        (uint256 expectedEth, uint256 minEthAmount, uint256 priceImpactBps) =
            _getSafeQuote(sovrAmount);

        IERC20(SOVR_TOKEN).safeTransferFrom(msg.sender, address(this), sovrAmount);
        IERC20(SOVR_TOKEN).safeApprove(UNISWAP_V3_ROUTER, sovrAmount);

        ethReceived = _executeSwap(
            msg.sender,
            sovrAmount,
            minEthAmount,
            deadline,
            expectedEth,
            priceImpactBps
        );
    }

    // --- Keeper Function ---
    function convertForUser(
        address user,
        uint256 sovrAmount,
        uint256 deadline
    ) external nonReentrant whenNotPaused returns (uint256 ethReceived) {
        require(authorizedKeepers[msg.sender], "SOVRBridge: Not authorized keeper");
        _validateConversion(sovrAmount, deadline);
        _checkMonthlyLimit(sovrAmount);

        (uint256 expectedEth, uint256 minEthAmount, uint256 priceImpactBps) =
            _getSafeQuote(sovrAmount);

        IERC20(SOVR_TOKEN).safeTransferFrom(user, address(this), sovrAmount);
        IERC20(SOVR_TOKEN).safeApprove(UNISWAP_V3_ROUTER, sovrAmount);

        ethReceived = _executeSwap(
            user,
            sovrAmount,
            minEthAmount,
            deadline,
            expectedEth,
            priceImpactBps
        );
    }

    // --- Internal Helpers ---
    function _validateConversion(uint256 sovrAmount, uint256 deadline) internal view {
        require(sovrAmount >= MIN_CONVERSION_AMOUNT, "SOVRBridge: Amount too small");
        require(sovrAmount <= MAX_SINGLE_CONVERSION, "SOVRBridge: Amount exceeds max");
        require(deadline >= block.timestamp + MIN_DEADLINE_SECONDS, "SOVRBridge: Deadline too short");
        require(deadline <= block.timestamp + MAX_DEADLINE_SECONDS, "SOVRBridge: Deadline too long");
    }

    function _checkMonthlyLimit(uint256 sovrAmount) internal {
        if (block.timestamp >= lastResetTimestamp + 30 days) {
            currentMonthConversions = 0;
            lastResetTimestamp = block.timestamp;
        }
        require(
            currentMonthConversions + sovrAmount <= monthlyConversionLimit,
            "SOVRBridge: Monthly limit exceeded"
        );
    }

    function _getSafeQuote(uint256 sovrAmount)
        internal
        view
        returns (
            uint256 expectedEth,
            uint256 minEthAmount,
            uint256 priceImpactBps
        )
    {
        expectedEth = IQuoterV2(QUOTER_V2).quoteExactInputSingle(
            SOVR_TOKEN, WETH, swapFeeTier, sovrAmount, 0
        );
        minEthAmount = (expectedEth * (10000 - MAX_SLIPPAGE_BPS)) / 10000;
        priceImpactBps = _checkPriceImpact(sovrAmount);

        if (priceImpactBps > 30) emit PriceImpactWarning(priceImpactBps); // 0.3% threshold
    }

    function _checkPriceImpact(uint256 amountIn)
        internal
        view
        returns (uint256 impactBps)
    {
        uint256 expectedOut = IQuoterV2(QUOTER_V2).quoteExactInputSingle(
            SOVR_TOKEN, WETH, swapFeeTier, amountIn, 0
        );
        return amountIn < 1000e18 ? 5 : Math.min((amountIn * 10000) / (expectedOut * 10) / 10, 100);
    }

    function _executeSwap(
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
        require(wethReceived >= minEthAmount, "SOVRBridge: Slippage exceeded");

        IWETH(WETH).withdraw(wethReceived);
        (bool success, ) = recipient.call{value: wethReceived}("");
        require(success, "SOVRBridge: ETH transfer failed");

        _recordConversion(recipient, sovrAmount, wethReceived, expectedEth, priceImpactBps);
        currentMonthConversions += sovrAmount;
        return wethReceived;
    }

    function _recordConversion(
        address user,
        uint256 sovrAmount,
        uint256 ethAmount,
        uint256 expectedAmount,
        uint256 priceImpactBps
    ) internal {
        bytes32 txHash = keccak256(abi.encodePacked(user, sovrAmount, ethAmount, block.timestamp));
        conversions.push(Conversion({
            user: user,
            sovrAmount: sovrAmount,
            ethAmount: ethAmount,
            expectedAmount: expectedAmount,
            priceImpactBps: priceImpactBps,
            timestamp: block.timestamp,
            txHash: txHash
        }));
        userConversions[user].push(conversions.length - 1);
        emit ConversionExecuted(user, sovrAmount, ethAmount, expectedAmount, priceImpactBps, block.timestamp);
    }

    // --- Admin Functions ---
    function updateMonthlyLimit(uint256 newLimit) external onlyOwner {
        require(newLimit > 0, "SOVRBridge: Invalid limit");
        monthlyConversionLimit = newLimit;
        emit MonthlyLimitUpdated(newLimit);
    }

    function updateSwapFeeTier(uint24 newFeeTier) external onlyOwner {
        require(newFeeTier == 500 || newFeeTier == 3000 || newFeeTier == 10000, "SOVRBridge: Invalid fee");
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

    function emergencyWithdraw(address token) external onlyOwner nonReentrant {
        if (token == address(0)) {
            uint256 balance = address(this).balance;
            (bool success, ) = owner().call{value: balance}("");
            require(success, "SOVRBridge: ETH withdrawal failed");
            emit EmergencyWithdrawal(address(0), balance);
        } else {
            uint256 balance = IERC20(token).balanceOf(address(this));
            IERC20(token).safeTransfer(owner(), balance);
            emit EmergencyWithdrawal(token, balance);
        }
    }

    // --- View Functions ---
    function getUserConversions(address user) external view returns (Conversion[] memory) {
        uint256[] memory indices = userConversions[user];
        Conversion[] memory history = new Conversion[](indices.length);
        for (uint256 i = 0; i < indices.length; i++) {
            history[i] = conversions[indices[i]];
        }
        return history;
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

    function getSafeQuote(uint256 sovrAmount) external view returns (
        uint256 expectedEth,
        uint256 minEthAmount,
        uint256 priceImpactBps
    ) {
        return _getSafeQuote(sovrAmount);
    }

    receive() external payable {}
}