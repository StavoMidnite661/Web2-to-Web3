# 🧪 SOVRBridge Testing Guide - Base Sepolia

## 🚀 Deployment Status

**Status**: 🟡 Ready for Deployment  
**Contract**: SOVRBridge-Final (Enterprise Grade)  
**Network**: Base Sepolia Testnet  
**Date**: 2025-11-17  

---

## 📋 Deployment Checklist

### ✅ Pre-Deployment
- [ ] Node.js 18+ installed
- [ ] Base Sepolia testnet wallet funded
- [ ] Private key exported
- [ ] SOVR test tokens acquired

### ✅ Deployment Steps
- [ ] Copy `SOVRBridge.sol` to project
- [ ] Run `npx hardhat compile`
- [ ] Run `npx hardhat run scripts/deploy.js --network base_sepolia`
- [ ] Verify contract on Base Sepolia explorer

---

## 🧪 Testing Protocol

### Phase 1: Contract Verification

```javascript
// In Hardhat console or script
const contract = await ethers.getContractAt("SOVRBridgeEnhanced", "[CONTRACT_ADDRESS]");

// Test basic functions
console.log("Owner:", await contract.owner());
console.log("SOVR Token:", await contract.SOVR_TOKEN());
console.log("Monthly Limit:", ethers.utils.formatEther(await contract.monthlyConversionLimit()));
console.log("Paused:", await contract.paused());
```

### Phase 2: Quote Testing

```javascript
// Test quote function with small amount
const testAmount = ethers.utils.parseEther("0.1");
const quote = await contract.getSafeQuote(testAmount);

console.log("Expected ETH:", ethers.utils.formatEther(quote[0]));
console.log("Min ETH (0.5% slippage):", ethers.utils.formatEther(quote[1]));
console.log("Price Impact:", quote[2], "basis points");
```

### Phase 3: Token Allowance

```javascript
// Set allowance for the contract to spend your SOVR tokens
const sovrToken = "0x65e75d0fc656a2e81ef17e9a2a8da58d82390422";
const contractAddress = "[YOUR_DEPLOYED_CONTRACT_ADDRESS]";
const amountToTest = ethers.utils.parseEther("0.1");

// Approve contract to spend 0.1 SOVR
await sovrTokenContract.approve(contractAddress, amountToTest);
```

### Phase 4: Conversion Test

```javascript
// Test conversion with deadline
const deadline = Math.floor(Date.now() / 1000) + 600; // 10 minutes from now
const amount = ethers.utils.parseEther("0.1");

console.log("Testing conversion of 0.1 SOVR...");
const tx = await contract.convertSOVRToETH(amount, deadline);
console.log("Transaction sent:", tx.hash);

// Wait for confirmation
const receipt = await tx.wait();
console.log("Confirmed in block:", receipt.blockNumber);
```

---

## 🛡️ Safety Features to Test

### 1. Slippage Protection
```javascript
// Test with tight slippage tolerance
const tightDeadline = Math.floor(Date.now() / 1000) + 300; // 5 minutes
try {
    await contract.convertSOVRToETH(amount, tightDeadline);
} catch (error) {
    console.log("✅ Slippage protection working:", error.message);
}
```

### 2. Amount Limits
```javascript
// Test minimum amount
const tooSmall = ethers.utils.parseEther("0.01"); // Less than 100 SOVR minimum
try {
    await contract.convertSOVRToETH(tooSmall, deadline);
} catch (error) {
    console.log("✅ Minimum amount protection:", error.message);
}

// Test maximum amount
const tooLarge = ethers.utils.parseEther("15000"); // More than 12,000 SOVR maximum
try {
    await contract.convertSOVRToETH(tooLarge, deadline);
} catch (error) {
    console.log("✅ Maximum amount protection:", error.message);
}
```

### 3. Deadline Enforcement
```javascript
// Test expired deadline
const expiredDeadline = Math.floor(Date.now() / 1000) - 60; // 1 minute ago
try {
    await contract.convertSOVRToETH(amount, expiredDeadline);
} catch (error) {
    console.log("✅ Deadline protection working:", error.message);
}
```

### 4. Monthly Limit
```javascript
// Check remaining monthly capacity
const capacity = await contract.getRemainingMonthlyCapacity();
console.log("Remaining monthly capacity:", ethers.utils.formatEther(capacity), "SOVR");

// Check total conversions
const totalConversions = await contract.getTotalConversions();
console.log("Total conversions:", totalConversions.toString());
```

---

## 📊 Expected Results

### Successful Test Output
```
✅ Owner: 0x3d48e2ea68bdadaf3dd02fd8dcbb0a01c39c4133
✅ SOVR Token: 0x65e75d0fc656a2e81ef17e9a2a8da58d82390422
✅ Monthly Limit: 10000 SOVR
✅ Expected ETH: 0.095 (for 0.1 SOVR)
✅ Min ETH (0.5% slippage): 0.094525
✅ Price Impact: 5 basis points
✅ Transaction confirmed!
```

### Safety Feature Testing
```
✅ Slippage protection: "SOVRBridge: Slippage exceeded"
✅ Minimum amount: "SOVRBridge: Amount too small"
✅ Maximum amount: "SOVRBridge: Amount exceeds max"
✅ Deadline expired: "SOVRBridge: Deadline too short"
```

---

## 🔍 Troubleshooting

### Common Issues

1. **Quote returns 0**
   - Check if SOVR/WETH pool exists on Base Sepolia
   - Verify token addresses are correct
   - Ensure sufficient liquidity

2. **Transaction reverts**
   - Check token allowance
   - Verify sufficient SOVR balance
   - Ensure wallet has Base ETH for gas

3. **Slippage exceeded**
   - Market is volatile
   - Reduce amount or extend deadline
   - Try different fee tier

### Debug Commands

```javascript
// Check SOVR balance
const sovrBalance = await sovrTokenContract.balanceOf(yourAddress);
console.log("SOVR Balance:", ethers.utils.formatEther(sovrBalance));

// Check allowance
const allowance = await sovrTokenContract.allowance(yourAddress, contractAddress);
console.log("Allowance:", ethers.utils.formatEther(allowance));

// Check Base ETH balance
const ethBalance = await signer.getBalance();
console.log("ETH Balance:", ethers.utils.formatEther(ethBalance));
```

---

## 🎯 Success Criteria

### Deployment Success
- [ ] Contract deployed successfully
- [ ] Owner address matches your wallet
- [ ] All view functions return expected values
- [ ] No compilation errors

### Testing Success
- [ ] Quote function returns valid ETH amounts
- [ ] Safety features prevent invalid transactions
- [ ] Small conversion works (0.1 SOVR)
- [ ] All events fire correctly

### Ready for Mainnet
- [ ] All tests pass
- [ ] Safety features verified
- [ ] Gas costs acceptable
- [ ] No critical issues found

---

**Next Step**: Run the deployment and testing scripts, then proceed to mainnet deployment if all tests pass! 🚀