# SOVR Bridge Smart Contracts

## Overview
Smart contracts for converting SOVR tokens to ETH on Base Network via Uniswap V3.

## Contracts

### SOVRBridge.sol
Main bridge contract with:
- SOVR→ETH conversion via Uniswap V3
- Monthly limits ($10K default)
- Transaction limits ($100-$12K)
- Emergency pause
- Conversion tracking

### UniswapV3Integration.sol
Helper contract for Uniswap V3 interfaces and configuration.

## Deployment

```bash
# Install dependencies
npm install

# Configure environment
export PRIVATE_KEY="your_deployer_private_key"
export BASESCAN_API_KEY="your_api_key"  # Optional

# Deploy to Base Network
npm run deploy:base

# Verify (optional)
npx hardhat verify --network base <ADDRESS> 0x65e75d0fc656a2e81ef17e9a2a8da58d82390422
```

## Configuration

- **SOVR Token**: `0x65e75d0fc656a2e81ef17e9a2a8da58d82390422`
- **Uniswap V3 Router**: `0x2626664c2603336E57B271c5C0b26F421741e481`
- **Network**: Base (Chain ID: 8453)

## Security Features

- Pausable (owner can emergency stop)
- ReentrancyGuard (prevents reentrancy attacks)
- Ownable (access control)
- Monthly conversion limits
- Per-transaction limits

## Testing

Before mainnet deployment, test on Base Sepolia:
```bash
npm run deploy:baseSepolia
```

## After Deployment

1. Note the deployed contract address
2. Update frontend with the address
3. Verify on BaseScan
4. Test with small amount
5. Set up monitoring
