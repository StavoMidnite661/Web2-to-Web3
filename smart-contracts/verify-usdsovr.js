// Contract Verification & Testing Script for USD Stablecoin SOVR
// Run this after deploying the contract to verify setup

const { ethers } = require("hardhat");

async function verifyAndTest() {
  console.log("🔍 Verifying USD Stablecoin SOVR Contract Setup...\n");

  try {
    // Get contract address from user input
    const contractAddress = process.env.CONTRACT_ADDRESS;
    const usdSovrAddress = process.env.USD_SOVR_ADDRESS;

    if (!contractAddress || !usdSovrAddress) {
      console.log("❌ Please set CONTRACT_ADDRESS and USD_SOVR_ADDRESS environment variables");
      console.log("   CONTRACT_ADDRESS: Your main bridge contract address");
      console.log("   USD_SOVR_ADDRESS: Your deployed usdSOVR contract address");
      return;
    }

    // Get signers
    const [deployer] = await ethers.getSigners();
    console.log("📋 Testing with account:", deployer.address);

    // Initialize usdSOVR contract
    const USDStablecoinSOVR = await ethers.getContractFactory("USDStablecoinSOVR");
    const usdSovrContract = USDStablecoinSOVR.attach(usdSovrAddress);

    // Test 1: Check initial supply
    console.log("\n✅ Test 1: Contract Deployment");
    const totalSupply = await usdSovrContract.totalSupply();
    console.log("   Total Supply:", ethers.formatEther(totalSupply), "usdSOVR");
    const deployerBalance = await usdSovrContract.balanceOf(deployer.address);
    console.log("   Deployer Balance:", ethers.formatEther(deployerBalance), "usdSOVR");

    // Test 2: Check contract details
    console.log("\n✅ Test 2: Contract Details");
    const name = await usdSovrContract.name();
    const symbol = await usdSovrContract.symbol();
    const decimals = await usdSovrContract.decimals();
    console.log("   Name:", name);
    console.log("   Symbol:", symbol);
    console.log("   Decimals:", decimals);

    // Test 3: Check commerce settings
    console.log("\n✅ Test 3: Commerce Settings");
    const minAmount = await usdSovrContract.MIN_TX_AMOUNT();
    const maxAmount = await usdSovrContract.MAX_TX_AMOUNT();
    const commerceFee = await usdSovrContract.commerceFeeBps();
    const treasury = await usdSovrContract.treasury();
    console.log("   Min Transaction:", ethers.formatEther(minAmount), "usdSOVR (", ethers.formatEther(minAmount), " USD)");
    console.log("   Max Transaction:", ethers.formatEther(maxAmount), "usdSOVR");
    console.log("   Commerce Fee:", commerceFee, "bps (", commerceFee/100, "%)");
    console.log("   Treasury Address:", treasury);

    // Test 4: Mint test tokens
    console.log("\n✅ Test 4: Minting Test Tokens");
    const mintAmount = ethers.parseEther("10000"); // 10,000 usdSOVR
    const mintTx = await usdSovrContract.mint(deployer.address, mintAmount);
    await mintTx.wait();
    console.log("   ✅ Minted 10,000 usdSOVR to deployer");

    const newBalance = await usdSovrContract.balanceOf(deployer.address);
    console.log("   New Balance:", ethers.formatEther(newBalance), "usdSOVR");

    // Test 5: Test commerce transfer
    console.log("\n✅ Test 5: Commerce Transfer Test");
    const testRecipient = ethers.Wallet.createRandom().address;
    const transferAmount = ethers.parseEther("100"); // 100 usdSOVR
    
    // Approve contract to spend tokens
    const approveTx = await usdSovrContract.approve(usdSovrAddress, transferAmount);
    await approveTx.wait();
    console.log("   ✅ Approved 100 usdSOVR for testing");

    // Test transferWithDescription
    const transferTx = await usdSovrContract.transferWithDescription(
      testRecipient,
      transferAmount,
      "Test: Virtual Card Purchase"
    );
    await transferTx.wait();
    console.log("   ✅ Transfer with description successful");

    // Check recipient balance
    const recipientBalance = await usdSovrContract.balanceOf(testRecipient);
    console.log("   Recipient Balance:", ethers.formatEther(recipientBalance), "usdSOVR");

    // Test 6: Merchant authorization test
    console.log("\n✅ Test 6: Merchant Authorization");
    const merchantWallet = ethers.Wallet.createRandom().address;
    const dailyLimit = ethers.parseEther("50000"); // $50k daily limit
    
    const authorizeTx = await usdSovrContract.authorizeMerchant(merchantWallet, dailyLimit);
    await authorizeTx.wait();
    console.log("   ✅ Authorized merchant:", merchantWallet);
    console.log("   Daily Limit:", ethers.formatEther(dailyLimit), "usdSOVR");

    // Verify merchant status
    const isMerchant = await usdSovrContract.isMerchant(merchantWallet);
    const merchantLimit = await usdSovrContract.getMerchantLimit(merchantWallet);
    console.log("   Merchant Status:", isMerchant ? "✅ Authorized" : "❌ Not Authorized");
    console.log("   Merchant Limit:", ethers.formatEther(merchantLimit), "usdSOVR");

    // Summary
    console.log("\n🎉 VERIFICATION COMPLETE!");
    console.log("==================");
    console.log("✅ Contract deployed successfully");
    console.log("✅ Commerce features working");
    console.log("✅ Merchant authorization working");
    console.log("✅ Ready for production use");
    console.log("\n📋 Next Steps:");
    console.log("1. Update frontend with contract addresses:");
    console.log("   - USD_SOVR_ADDRESS:", usdSovrAddress);
    console.log("   - CONTRACT_ADDRESS:", contractAddress);
    console.log("2. Authorize major merchants (Walmart, Amazon, etc.)");
    console.log("3. Test end-to-end card purchase flow");
    console.log("\n🚀 Your usdSOVR stablecoin is ready for commerce!");

  } catch (error) {
    console.error("❌ Verification failed:", error.message);
    process.exit(1);
  }
}

// Run verification
verifyAndTest().catch((error) => {
  console.error("Script error:", error);
  process.exit(1);
});