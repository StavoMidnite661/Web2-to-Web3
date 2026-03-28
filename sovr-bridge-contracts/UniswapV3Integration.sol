// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title UniswapV3Integration
 * @dev Helper contract for Uniswap V3 swap integration on Base Network
 * Provides interface definitions and utility functions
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

/**
 * @dev Uniswap V3 configuration for Base Network
 */
library UniswapV3Config {
    // Uniswap V3 addresses on Base
    address public constant SWAP_ROUTER = 0x2626664c2603336E57B271c5C0b26F421741e481;
    address public constant QUOTER_V2 = 0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a;
    
    // Common fee tiers
    uint24 public constant FEE_LOW = 500;        // 0.05%
    uint24 public constant FEE_MEDIUM = 3000;    // 0.3%
    uint24 public constant FEE_HIGH = 10000;     // 1%
    
    // WETH address on Base
    address public constant WETH = 0x4200000000000000000000000000000000000006;
}
