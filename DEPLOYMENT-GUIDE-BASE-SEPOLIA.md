# SOVRBridge-Final Deployment Guide - Base Sepolia Testnet

## 🚀 Deployment Instructions

### Prerequisites
1. **Node.js 18+** installed
2. **SOVR test tokens** for testing (0.1 SOVR minimum)
3. **Private key** for Base Sepolia testnet wallet

### Step 1: Setup Project

```bash
# Create project directory
mkdir sovr-bridge-testnet
cd sovr-bridge-testnet

# Initialize npm
npm init -y

# Install dependencies
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox @openzeppelin/contracts

# Initialize Hardhat
npx hardhat init
```

### Step 2: Configure Hardhat

Create `hardhat.config.js`:

```javascript
require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    base_sepolia: {
      url: "https://sepolia.base.org",
      chainId: 84532,
      accounts: process.env.BASE_TESTNET_PRIVATE_KEY ? [process.env.BASE_TESTNET_PRIVATE_KEY] : [],
    },
  },
};
```

### Step 3: Set Environment Variable

```bash
export BASE_TESTNET_PRIVATE_KEY="your_private_key_here"
```

### Step 4: Deploy Contract

```bash
# Compile contracts
npx hardhat compile

# Deploy to Base Sepolia
npx hardhat run scripts/deploy.js --network base_sepolia
```

## 📋 Contract Information

**SOVRBridge-Final Contract:**
- **File**: `contracts/SOVRBridge.sol`
- **Features**: Enterprise-grade with all safety features
- **Gas Limit**: ~2.5M gas
- **SOVR Token**: `0x65e75d0fc656a2e81ef17e9a2a8da58d82390422`
- **Uniswap V3 Router**: `0x2626664c2603336E57B271c5C0b26F421741e481`

## 🧪 Testing Protocol

### Pre-Deployment Tests
1. ✅ Compile contract successfully
2. ✅ Verify Base Sepolia network connection
3. ✅ Check wallet balance (minimum 0.01 ETH)

### Post-Deployment Tests
1. ✅ Verify contract ownership
2. ✅ Test `getSafeQuote()` function
3. ✅ Test `getRemainingMonthlyCapacity()`
4. ✅ Test `getTotalConversions()`

### Functional Tests
1. **Small Amount Test**: 0.1 SOVR conversion
2. **Slippage Protection**: Verify 0.5% slippage tolerance
3. **Deadline Enforcement**: Test transaction timeout
4. **Monthly Limits**: Verify 10,000 SOVR monthly cap

## 🔍 Verification Links

- **Base Sepolia Explorer**: https://sepolia.basescan.org/
- **Contract**: https://sepolia.basescan.org/address/[YOUR_CONTRACT_ADDRESS]
- **SOVR Token**: https://sepolia.basescan.org/address/0x65e75d0fc656a2e81ef17e9a2a8da58d82390422

## ⚠️ Important Notes

1. **Testnet Only**: This deployment is for testing only
2. **Small Amounts**: Use small SOVR amounts for testing (0.1-1 SOVR)
3. **Allowance Required**: Set token allowance before testing conversions
4. **Monitor Gas**: Base Sepolia has lower gas costs than mainnet

## 🔧 Troubleshooting

### Common Issues
1. **Network Error**: Check Base Sepolia RPC URL
2. **Insufficient Gas**: Ensure wallet has testnet ETH
3. **Compilation Error**: Verify Solidity version (0.8.20)
4. **Deployment Timeout**: Increase timeout in config

### Error Solutions
```bash
# Clear cache
rm -rf cache/ artifacts/

# Recompile
npx hardhat compile

# Retry deployment
npx hardhat run scripts/deploy.js --network base_sepolia
```

## 📊 Expected Results

After successful deployment:
- ✅ Contract deployed to Base Sepolia
- ✅ Owner address confirmed
- ✅ Monthly limit set to 10,000 SOVR
- ✅ All safety features active
- ✅ Ready for testing

## 🚀 Next Steps

1. **Deploy to testnet** (current step)
2. **Test with 0.1 SOVR**
3. **Verify all safety features**
4. **Deploy to mainnet**
5. **Begin production usage**

---

**Status**: 🟡 Ready for Deployment
**Contract**: SOVRBridge-Final (Enterprise Grade)
**Network**: Base Sepolia Testnet
**Date**: 2025-11-17