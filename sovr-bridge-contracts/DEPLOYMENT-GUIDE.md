# SOVRBridge Enhanced - Production Deployment Guide

## Overview

The SOVRBridge Enhanced contract is a production-ready bridge for converting SOVR tokens to ETH on Base Network with comprehensive safety features to prevent MEV exploits, slippage, and other DeFi risks.

## Key Safety Improvements

### 1. **Slippage Protection**
- **Maximum Slippage**: 0.5% (configurable via `MAX_SLIPPAGE_BPS`)
- **Auto-calculation**: Safe minimum output calculated automatically
- **MEV Resistance**: Protects against sandwich attacks

```solidity
// Example usage - slippage is calculated automatically
(uint256 expectedEth, uint256 minEthAmount,) = bridge.getSafeQuote(1000e18);
// minEthAmount = expectedEth * 99.5% (0.5% slippage tolerance)
```

### 2. **Deadline Enforcement**
- **Minimum Deadline**: 5 minutes (`MIN_DEADLINE_SECONDS`)
- **Maximum Deadline**: 30 minutes (prevents stale transactions)
- **Automatic Validation**: All swaps enforce proper deadlines

```solidity
// Recommended usage
uint256 deadline = block.timestamp + 300; // 5 minutes
bridge.convertSOVRToETH(amount, deadline);
```

### 3. **Price Impact Monitoring**
- **Real-time Impact Calculation**: Uses QuoterV2 for accurate quotes
- **Warning System**: Emits events for high price impact (>0.3%)
- **Smart Routing**: Suggests optimal pool selection

```solidity
// Get price impact before swapping
uint256 impactBps = bridge.getCurrentPriceImpact(sovrAmount);
if (impactBps > 30) {
    console.log("⚠️ High price impact - consider smaller amount");
}
```

### 4. **Token Allowance Safety**
- **Auto-Approval**: Router approval handled automatically
- **SafeERC20**: Uses OpenZeppelin's SafeERC20 to prevent approval issues
- **Revert Protection**: Fails safely on approval problems

### 5. **Comprehensive Event Tracking**
- **Conversion Events**: Detailed swap tracking
- **Price Impact Warnings**: High impact alerts
- **Swap Execution**: Complete audit trail

```solidity
// Events emitted for monitoring
event ConversionExecuted(
    address indexed user,
    uint256 sovrAmount,
    uint256 ethReceived,
    uint256 expectedAmount,
    uint256 priceImpactBps,
    uint256 timestamp
);
```

## Deployment Instructions

### Prerequisites
1. **Wallet with Base Network ETH** (for gas fees ~$1-2)
2. **Private Key** (for deployment)
3. **SOVR Token Access** (for testing)

### Step 1: Environment Setup
```bash
cd sovr-bridge-contracts
npm install @openzeppelin/contracts hardhat ethers dotenv
```

### Step 2: Configure Network
```javascript
// hardhat.config.js
require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

module.exports = {
  solidity: "0.8.20",
  networks: {
    base: {
      url: "https://mainnet.base.org",
      accounts: [process.env.PRIVATE_KEY]
    }
  }
};
```

### Step 3: Deploy Contract
```bash
npx hardhat run deploy-enhanced.js --network base
```

### Step 4: Verify Deployment
```javascript
// Test with small amount (0.1 SOVR)
const bridge = await ethers.getContractAt("SOVRBridgeEnhanced", DEPLOYED_ADDRESS);

// Get safe quote
const quote = await bridge.getSafeQuote(ethers.parseEther("0.1"));
console.log("Expected ETH:", ethers.formatEther(quote.expectedEth));
console.log("Min ETH:", ethers.formatEther(quote.minEthAmount));
console.log("Price Impact:", quote.priceImpactBps / 100, "%");
```

## Safe Usage Patterns

### 1. **Individual Conversions**
```javascript
// Step 1: Get quote and check safety
const sovrAmount = ethers.parseEther("100"); // 100 SOVR
const quote = await bridge.getSafeQuote(sovrAmount);

// Step 2: Check price impact
if (quote.priceImpactBps > 30) {
    console.log("⚠️ High impact - consider smaller amount");
    return;
}

// Step 3: Execute conversion with safety deadline
const deadline = Math.floor(Date.now() / 1000) + 300; // 5 minutes
await bridge.convertSOVRToETH(sovrAmount, deadline);
```

### 2. **Automated Conversions (Keepers)**
```javascript
// Set up authorized keeper
await bridge.setAuthorizedKeeper(KEEPER_ADDRESS, true);

// Keeper can convert for users
const deadline = Math.floor(Date.now() / 1000) + 300;
await bridge.convertForUser(USER_ADDRESS, sovrAmount, deadline);
```

### 3. **Compliance Monitoring**
```javascript
// Check monthly usage
const monthlyLimit = await bridge.monthlyConversionLimit();
const used = await bridge.currentMonthConversions();
const remaining = await bridge.getRemainingMonthlyCapacity();

console.log(`Monthly limit: ${ethers.formatEther(monthlyLimit)} SOVR`);
console.log(`Used: ${ethers.formatEther(used)} SOVR`);
console.log(`Remaining: ${ethers.formatEther(remaining)} SOVR`);
```

## Risk Management

### 1. **Maximum Transaction Sizes**
- **Minimum**: 100 SOVR (prevents dust attacks)
- **Maximum**: 12,000 SOVR per transaction
- **Monthly**: 10,000 SOVR total limit

### 2. **Price Impact Limits**
- **Warning Threshold**: 0.3% (30 bps)
- **Maximum Recommended**: 1% (100 bps)
- **Automatic Detection**: Real-time impact calculation

### 3. **Emergency Controls**
```javascript
// Emergency pause (owner only)
await bridge.pause();

// Emergency withdrawal (owner only)
await bridge.emergencyWithdraw(SOVR_TOKEN_ADDRESS);

// Unpause when safe
await bridge.unpause();
```

## Monitoring & Alerting

### 1. **Price Impact Alerts**
```javascript
// Monitor for high price impact events
bridge.on("PriceImpactWarning", (user, amountIn, expectedOut, actualOut, impactBps) => {
    console.log(`🚨 High price impact: ${impactBps/100}% for ${ethers.formatEther(amountIn)} SOVR`);
    // Alert trading team or reduce size
});
```

### 2. **Conversion Tracking**
```javascript
// Get user conversion history
const userHistory = await bridge.getUserConversions(userAddress);
userHistory.forEach(conversion => {
    console.log(`${conversion.sovrAmount} SOVR → ${ethers.formatEther(conversion.ethAmount)} ETH`);
    console.log(`Price Impact: ${conversion.priceImpactBps/100}%`);
});
```

### 3. **Monthly Compliance Reporting**
```javascript
// Generate compliance report
const totalConversions = await bridge.getTotalConversions();
const currentMonthUsage = await bridge.currentMonthConversions();
const remaining = await bridge.getRemainingMonthlyCapacity();

const report = {
    totalConversions,
    currentMonthUsage: ethers.formatEther(currentMonthUsage),
    remaining: ethers.formatEther(remaining),
    limit: ethers.formatEther(await bridge.monthlyConversionLimit())
};
```

## Production Checklist

### Pre-Deployment
- [ ] Test with small amounts (0.1 SOVR)
- [ ] Verify all addresses on Base Network
- [ ] Confirm monthly limits align with compliance requirements
- [ ] Set up monitoring and alerting
- [ ] Prepare emergency procedures

### Post-Deployment
- [ ] Configure authorized keepers
- [ ] Set up automated monitoring
- [ ] Test complete conversion flow
- [ ] Verify event tracking
- [ ] Document operational procedures

### Ongoing Operations
- [ ] Monitor price impact warnings
- [ ] Track monthly usage vs limits
- [ ] Regular security audits
- [ ] Compliance reporting
- [ ] Emergency response testing

## Security Features Summary

| Feature | Protection | Implementation |
|---------|------------|----------------|
| **Slippage** | 0.5% max loss | Auto-calculated minimums |
| **MEV** | Sandwich attacks | Deadline + slippage |
| **Price Impact** | Large trades | Real-time monitoring |
| **Deadlines** | Stale transactions | 5-30 minute windows |
| **Approvals** | Failed approvals | SafeERC20 + auto-approve |
| **Limits** | Abuse prevention | Per-transaction + monthly |
| **Emergency** | Contract issues | Pause + withdrawal |

## Support & Troubleshooting

### Common Issues

1. **"Insufficient output amount"**
   - **Cause**: Price moved during transaction
   - **Fix**: Check current price impact, try smaller amount

2. **"Deadline passed"**
   - **Cause**: Transaction took too long
   - **Fix**: Ensure deadline is at least 5 minutes ahead

3. **"Monthly limit exceeded"**
   - **Cause**: Converted too much this month
   - **Fix**: Wait for next month or increase limit (owner only)

### Emergency Procedures

1. **Contract Compromise**: `bridge.pause()` immediately
2. **High MEV Activity**: Increase deadline, reduce amounts
3. **Price Anomalies**: Pause until normal trading resumes

For technical support or security issues, contact the development team immediately.