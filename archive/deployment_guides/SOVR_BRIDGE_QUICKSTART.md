# SOVR Bridge - Quick Start Guide

## Overview
Convert ~$9,000/month of SOVR tokens to ETH on Base Network automatically.

## Backend Status
- Database: DEPLOYED
- Edge Functions: DEPLOYED  
- Cron Job: CONFIGURED (monthly on 1st)
- Supabase Project: xdhlobkjomilnwjhoucx

## Smart Contract Status
- Code: READY
- Location: `/workspace/sovr-bridge-contracts/`
- Status: AWAITING DEPLOYMENT

## Frontend Status
- Code: READY
- Location: `/workspace/sovr-bridge/`
- Status: AWAITING CONTRACT ADDRESS

## Quick Deploy (3 Steps)

### 1. Deploy Smart Contract (5 minutes)
```bash
cd /workspace/sovr-bridge-contracts
npm install
export PRIVATE_KEY="your_private_key_here"
npm run deploy:base
# Copy the deployed address
```

### 2. Update Frontend (1 minute)
Edit `/workspace/sovr-bridge/src/App.tsx`, line 11:
```typescript
const BRIDGE_CONTRACT_ADDRESS = '0xYOUR_DEPLOYED_ADDRESS_HERE';
```

### 3. Deploy Frontend (2 minutes)
```bash
cd /workspace/sovr-bridge
pnpm install
pnpm run build
# Deploy the dist/ directory
```

## Test Flow

1. Connect MetaMask to Base Network
2. Check SOVR balance displays
3. Convert 100 SOVR (test amount)
4. Create schedule for $9,000/month
5. Verify dashboard updates

## Key Addresses

- **SOVR Token**: `0x65e75d0fc656a2e81ef17e9a2a8da58d82390422`
- **Uniswap V3**: `0x2626664c2603336E57B271c5C0b26F421741e481`  
- **Base Network**: Chain ID 8453

## Monthly Automation

Once schedule is created:
- System runs on 1st of every month
- Converts target amount ($9,000)
- Updates next execution date
- Logs all transactions

## Compliance

- Transactions $3K+ logged automatically
- Track all conversions for tax reporting
- Use Form 8949 for IRS filing
- KYC required for Coinbase integration

## Support

- Full Documentation: `/workspace/SOVR_BRIDGE_COMPLETE.md`
- Deployment Guide: `/workspace/SOVR_BRIDGE_DEPLOYMENT.md`
- Research: `/workspace/docs/`

## Contact

For issues during deployment, refer to the research documents for technical details on:
- Uniswap V3 integration
- Base Network configuration
- Compliance requirements
