// Test script for SOVRBridge contract on Base Sepolia
// Run after successful deployment

const hre = require("hardhat");

async function testSOVRBridge(contractAddress) {
    console.log("🧪 Testing SOVRBridge Contract...\n");
    
    const contract = await hre.ethers.getContractAt("SOVRBridgeEnhanced", contractAddress);
    const [signer] = await hre.ethers.getSigners();
    
    console.log(`📍 Testing contract: ${contractAddress}`);
    console.log(`👤 Testing with: ${signer.address}\n`);
    
    // Test 1: Basic contract info
    console.log("📋 Test 1: Contract Information");
    try {
        const owner = await contract.owner();
        const sovrToken = await contract.SOVR_TOKEN();
        const monthlyLimit = await contract.monthlyConversionLimit();
        const paused = await contract.paused();
        
        console.log(`   ✅ Owner: ${owner}`);
        console.log(`   ✅ SOVR Token: ${sovrToken}`);
        console.log(`   ✅ Monthly Limit: ${hre.ethers.utils.formatEther(monthlyLimit)} SOVR`);
        console.log(`   ✅ Paused: ${paused}`);
    } catch (error) {
        console.log(`   ❌ Failed: ${error.message}`);
    }
    
    console.log("\n💰 Test 2: Quote Function");
    try {
        // Test with 0.1 SOVR
        const testAmount = hre.ethers.utils.parseEther("0.1");
        const quote = await contract.getSafeQuote(testAmount);
        
        console.log(`   ✅ Test Amount: 0.1 SOVR`);
        console.log(`   ✅ Expected ETH: ${hre.ethers.utils.formatEther(quote[0])}`);
        console.log(`   ✅ Min ETH (0.5% slippage): ${hre.ethers.utils.formatEther(quote[1])}`);
        console.log(`   ✅ Price Impact: ${quote[2]} basis points`);
        
        // Check if quote is reasonable
        if (quote[0].gt(0)) {
            console.log(`   ✅ Quote looks valid`);
        } else {
            console.log(`   ⚠️  Quote is zero - check token liquidity`);
        }
    } catch (error) {
        console.log(`   ❌ Failed: ${error.message}`);
    }
    
    console.log("\n📊 Test 3: Analytics Functions");
    try {
        const capacity = await contract.getRemainingMonthlyCapacity();
        const totalConversions = await contract.getTotalConversions();
        
        console.log(`   ✅ Remaining Monthly Capacity: ${hre.ethers.utils.formatEther(capacity)} SOVR`);
        console.log(`   ✅ Total Conversions: ${totalConversions}`);
    } catch (error) {
        console.log(`   ❌ Failed: ${error.message}`);
    }
    
    console.log("\n🔒 Test 4: Safety Features");
    try {
        // Test minimum amount validation
        const minAmount = await contract.MIN_CONVERSION_AMOUNT();
        const maxSingleConversion = await contract.MAX_SINGLE_CONVERSION();
        const maxSlippageBps = await contract.MAX_SLIPPAGE_BPS();
        
        console.log(`   ✅ Min Amount: ${hre.ethers.utils.formatEther(minAmount)} SOVR`);
        console.log(`   ✅ Max Single Conversion: ${hre.ethers.utils.formatEther(maxSingleConversion)} SOVR`);
        console.log(`   ✅ Max Slippage: ${maxSlippageBps} basis points (${maxSlippageBps/100}%)`);
        
        // Test deadline constraints
        const minDeadline = await contract.MIN_DEADLINE_SECONDS();
        const maxDeadline = await contract.MAX_DEADLINE_SECONDS();
        
        console.log(`   ✅ Min Deadline: ${minDeadline} seconds (${minDeadline/60} minutes)`);
        console.log(`   ✅ Max Deadline: ${maxDeadline} seconds (${maxDeadline/60} minutes)`);
        
    } catch (error) {
        console.log(`   ❌ Failed: ${error.message}`);
    }
    
    console.log("\n🎯 Test 5: Price Impact Monitoring");
    try {
        // Test different amounts to see price impact
        const amounts = [
            hre.ethers.utils.parseEther("0.1"),
            hre.ethers.utils.parseEther("1"),
            hre.ethers.utils.parseEther("10")
        ];
        
        for (const amount of amounts) {
            const quote = await contract.getSafeQuote(amount);
            const impact = quote[2];
            console.log(`   💰 ${hre.ethers.utils.formatEther(amount)} SOVR: ${impact} bps impact`);
            
            if (impact > 30) {
                console.log(`   ⚠️  High price impact detected!`);
            }
        }
    } catch (error) {
        console.log(`   ❌ Failed: ${error.message}`);
    }
    
    console.log("\n✅ Basic Testing Complete!");
    console.log("\n📋 Next Steps:");
    console.log("1. Fund your wallet with SOVR tokens");
    console.log("2. Set token allowance: await contract.approve('[CONTRACT_ADDRESS]', amount)");
    console.log("3. Test conversion with small amount:");
    console.log("   const deadline = Math.floor(Date.now() / 1000) + 600;");
    console.log("   await contract.convertSOVRToEth('100000000000000000', deadline); // 0.1 SOVR");
    
    console.log("\n🔗 Contract Explorer:");
    console.log(`   https://sepolia.basescan.org/address/${contractAddress}`);
}

async function main() {
    const args = process.argv.slice(2);
    if (args.length === 0) {
        console.log("❌ Usage: node scripts/test.js [CONTRACT_ADDRESS]");
        console.log("   Example: node scripts/test.js 0x123...456");
        process.exit(1);
    }
    
    const contractAddress = args[0];
    await testSOVRBridge(contractAddress);
}

main().catch((error) => {
    console.error("❌ Test failed:", error);
    process.exit(1);
});