const hre = require("hardhat");
const { ethers } = require("hardhat");

async function main() {
    console.log("🚀 Starting SOVRBridge-Final deployment to Base Sepolia...\n");

    // Verify network
    const network = await hre.ethers.provider.getNetwork();
    console.log(`📡 Network: Base Sepolia (Chain ID: ${network.chainId})`);
    
    // Check deployment prerequisites
    const [deployer] = await hre.ethers.getSigners();
    const balance = await deployer.getBalance();
    console.log(`👤 Deployer: ${deployer.address}`);
    console.log(`💰 Balance: ${hre.ethers.utils.formatEther(balance)} ETH\n`);

    // Verify addresses for Base Sepolia
    console.log("🔍 Verifying Base Sepolia addresses...");
    const addresses = {
        SOVR_TOKEN: "0x65e75d0fc656a2e81ef17e9a2a8da58d82390422", // Production SOVR token
        UNISWAP_V3_ROUTER: "0x2626664c2603336E57B271c5C0b26F421741e481", // Base router
        QUOTER_V2: "0x3d4E4Ecbae29901EC7e5A12ad35F81ecF57C95E8", // Base quoter
        WETH: "0x4200000000000000000000000000000000000006" // Base WETH
    };

    // Verify addresses exist
    for (const [name, addr] of Object.entries(addresses)) {
        const code = await hre.ethers.provider.getCode(addr);
        if (code === "0x") {
            console.log(`⚠️  Warning: ${name} (${addr}) - No contract deployed`);
        } else {
            console.log(`✅ ${name}: ${addr}`);
        }
    }
    console.log();

    // Compile contract
    console.log("📦 Compiling SOVRBridge-Final contract...");
    await hre.run("compile");
    console.log("✅ Compilation successful\n");

    // Deploy contract
    console.log("🔧 Deploying SOVRBridge-Final...");
    const SOVRBridge = await hre.ethers.getContractFactory("SOVRBridgeEnhanced");
    
    const contract = await SOVRBridge.deploy(addresses.SOVR_TOKEN);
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
    console.log("\n📋 Next Steps:");
    console.log("1. Test conversion with small amount (0.1 SOVR)");
    console.log("2. Verify all safety features work");
    console.log("3. Deploy to mainnet if tests pass");
    console.log("\n💡 To test conversion:");
    console.log(`   const deadline = Math.floor(Date.now() / 1000) + 600; // 10 minutes`);
    console.log(`   await contract.convertSOVRToETH('${hre.ethers.utils.parseEther("0.1")}', deadline)`);
}

// Run deployment
main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ Deployment failed:", error);
        process.exit(1);
    });