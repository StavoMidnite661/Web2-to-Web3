// Remix IDE Deployment Guide for USDStablecoinSOVR
// Copy this contract to Remix IDE for deployment

/*
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/draft-ERC20Permit.sol";

// Full contract code here (same as above)
*/

// DEPLOYMENT INSTRUCTIONS:
// 1. Go to https://remix.ethereum.org
// 2. Create new file: USDStablecoinSOVR.sol
// 3. Copy the contract code above
// 4. Install OpenZeppelin dependencies in Remix:
//    - Click "Package Manager" tab
//    - Search "@openzeppelin/contracts" and install
// 5. Compile: 
//    - Compiler tab → set Version: 0.8.20
//    - Click "Compile USDStablecoinSOVR.sol"
// 6. Deploy:
//    - Deploy tab → Environment: "Injected Provider"
//    - Select your MetaMask wallet connected to desired network
//    - CONSTRUCTOR PARAMETERS:
//      name: "USD Stablecoin SOVR"
//      symbol: "usdSOVR"
//    - Click "Deploy"
// 7. Wait for transaction confirmation
// 8. Copy the deployed contract address
// 9. Save contract address for frontend integration

// TESTING COMMANDS (after deployment):
// 1. Check initial supply: balanceOf("your_address")
// 2. Mint test tokens: mint("your_address", 1000e18) [owner only]
// 3. Check balance: balanceOf("your_address") 
// 4. Transfer tokens: transfer("recipient_address", 100e18)
// 5. Transfer with description: transferWithDescription("recipient", 100e18, "Purchase: Grocery items")

// MERCHANT SETUP:
// After deployment, authorize major merchants:
// authorizeMerchant("merchant_address", 10000e18) // $10k daily limit