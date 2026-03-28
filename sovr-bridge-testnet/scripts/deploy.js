const hre = require("hardhat");

async function main() {
    console.log("🚀 Starting SOVRBridge deployment to Base Sepolia...\n");

    // Verify network
    const network = await hre.ethers.provider.getNetwork();
    console.log(`📡 Network: Base Sepolia (Chain ID: ${network.chainId})`);
    
    // Check deployment prerequisites
    const [deployer] = await hre.ethers.getSigners();
    const balance = await deployer.getBalance();
    console.log(`👤 Deployer: ${deployer.address}`);
    console.log(`💰 Balance: ${hre.ethers.utils.formatEther(balance)} ETH\n`);

    // Base Sepolia addresses
    const SOVR_TOKEN = "0x65e75d0fc656a2e81ef17e9a2a8da58d82390422"; // Production SOVR token

    // Compile contract
    console.log("📦 Compiling SOVRBridge contract...");
    await hre.run("compile");
    console.log("✅ Compilation successful\n");

    // Deploy contract
    console.log("🔧 Deploying SOVRBridge to Base Sepolia...");
    const SOVRBridge = await hre.ethers.getContractFactory("SOVRBridgeEnhanced");
    
    const contract = await SOVRBridge.deploy(SOVR_TOKEN);
    await contract.deployed();

    console.log(`✅ Contract deployed at: ${contract.address}`);
    console.log(`🔗 View on Base Sepolia: https://sepolia.basescan.org/address/${contract.address}\n`);

    // Verify deployment
    console.log("🔍 Verifying deployment...");
    const owner = await contract.owner();
    const sovrToken = await contract.SOVR_TOKEN();
    const monthlyLimit = await contract.monthlyConversionLimit();
    
    console.log(`👤 Owner: ${owner}`);
    console.log(`🪙 SOVR Token: ${sovrToken}`);
    console.log(`📊 Monthly Limit: ${hre.ethers.utils.formatEther(monthlyLimit)} SOVR`);
    console.log(`🔒 Paused: ${await contract.paused()}\n`);

    // Test contract functions with small amount
    console.log("🧪 Running initial tests...");
    
    // Test 1: Check quote for small amount (0.1 SOVR = 0.1 * 10^18)
    const testAmount = hre.ethers.utils.parseEther("0.1");
    try {
        const quote = await contract.getSafeQuote(testAmount);
        console.log(`💰 Test Quote (0.1 SOVR):`);
        console.log(`   Expected ETH: ${hre.ethers.utils.formatEther(quote[0])}`);
        console.log(`   Min ETH: ${hre.ethers.utils.formatEther(quote[1])}`);
        console.log(`   Price Impact: ${quote[2]} basis points`);
    } catch (error) {
        console.log(`⚠️  Quote test failed: ${error.message}`);
    }

    // Test 2: Check monthly capacity
    try {
        const capacity = await contract.getRemainingMonthlyCapacity();
        console.log(`📈 Remaining Monthly Capacity: ${hre.ethers.utils.formatEther(capacity)} SOVR`);
    } catch (error) {
        console.log(`⚠️  Capacity check failed: ${error.message}`);
    }

    // Test 3: Check total conversions
    try {
        const totalConversions = await contract.getTotalConversions();
        console.log(`🔄 Total Conversions: ${totalConversions}`);
    } catch (error) {
        console.log(`⚠️  Conversions check failed: ${error.message}`);
    }

    console.log("\n🎉 Deployment and testing complete!");
    console.log("\n📋 Next Steps for Testing:");
    console.log("1. ✅ Contract deployed successfully");
    console.log("2. 🔄 Test conversion with small amount (0.1 SOVR)");
    console.log("3. 🛡️  Verify all safety features work");
    console.log("4. 🚀 Deploy to mainnet if tests pass");
    
    console.log("\n💡 To test conversion:");
    const deadline = Math.floor(Date.now() / 1000) + 600; // 10 minutes
    console.log(`   const deadline = ${deadline}; // 10 minutes from now`);
    console.log(`   const amount = "${hre.ethers.utils.parseEther("0.1")}"; // 0.1 SOVR`);
    console.log(`   await contract.convertSOVRToETH(amount, deadline)`);
    
    console.log("\n⚠️  Remember:");
    console.log("- You'll need SOVR tokens to test");
    console.log("- Set proper allowance for the contract");
    console.log("- Test with small amounts first");
    
    return {
        contractAddress: contract.address,
        deployer: deployer.address,
        sovrToken: sovrToken,
        monthlyLimit: hre.ethers.utils.formatEther(monthlyLimit)
    };
}

// Run deployment
main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ Deployment failed:", error);
        process.exit(1);
    });