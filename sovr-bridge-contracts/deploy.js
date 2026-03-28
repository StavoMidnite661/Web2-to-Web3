/**
 * Deployment script for SOVR Bridge Contract on Base Network
 * 
 * Prerequisites:
 * 1. Install dependencies: npm install --save-dev hardhat @nomiclabs/hardhat-ethers ethers
 * 2. Configure hardhat.config.js with Base network settings
 * 3. Set PRIVATE_KEY in environment variables
 * 
 * Usage: npx hardhat run deploy.js --network base
 */

const hre = require("hardhat");

async function main() {
    console.log("Deploying SOVR Bridge Contract to Base Network...");
    
    // SOVR Token address on Base (as specified in requirements)
    const SOVR_TOKEN_ADDRESS = "0x65e75d0fc656a2e81ef17e9a2a8da58d82390422";
    
    // Get deployer
    const [deployer] = await hre.ethers.getSigners();
    console.log("Deploying with account:", deployer.address);
    
    // Get account balance
    const balance = await deployer.getBalance();
    console.log("Account balance:", hre.ethers.utils.formatEther(balance), "ETH");
    
    // Deploy SOVRBridge
    console.log("\nDeploying SOVRBridge contract...");
    const SOVRBridge = await hre.ethers.getContractFactory("SOVRBridge");
    const bridge = await SOVRBridge.deploy(SOVR_TOKEN_ADDRESS);
    
    await bridge.deployed();
    console.log("SOVRBridge deployed to:", bridge.address);
    
    // Verify deployment
    console.log("\nVerifying deployment...");
    const sovrToken = await bridge.SOVR_TOKEN();
    const router = await bridge.UNISWAP_V3_ROUTER();
    const monthlyLimit = await bridge.monthlyConversionLimit();
    
    console.log("Configuration:");
    console.log("  SOVR Token:", sovrToken);
    console.log("  Uniswap V3 Router:", router);
    console.log("  Monthly Limit:", hre.ethers.utils.formatEther(monthlyLimit), "SOVR");
    
    console.log("\n✅ Deployment successful!");
    console.log("\nNext steps:");
    console.log("1. Verify contract on BaseScan:");
    console.log(`   npx hardhat verify --network base ${bridge.address} ${SOVR_TOKEN_ADDRESS}`);
    console.log("2. Update frontend with contract address");
    console.log("3. Test conversion functionality");
    
    return bridge.address;
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
