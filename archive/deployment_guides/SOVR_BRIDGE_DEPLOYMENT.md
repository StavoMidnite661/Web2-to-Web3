# SOVR to Coinbase Card Bridge System - Deployment Guide

## Project Overview
Complete Web3 bridge system for converting SOVR stablecoin tokens to ETH on Base Network with automatic monthly conversions for living expenses.

## Architecture

### Smart Contracts
- **SOVRBridge.sol**: Main bridge contract for SOVR→ETH conversions via Uniswap V3
- **UniswapV3Integration.sol**: Helper contract for Uniswap V3 integration
- **Location**: `/workspace/sovr-bridge-contracts/`

### Backend (Supabase)
- **Database**: PostgreSQL tables for conversion tracking, schedules, and compliance logging
- **Edge Functions**:
  - `track-conversion`: Records and logs conversions
  - `monthly-conversion-scheduler`: Cron job for automated monthly conversions
  - `get-sovr-dashboard`: Fetches dashboard data
- **Cron Job**: Runs on 1st of each month at midnight UTC

### Frontend
- **Technology**: React + TypeScript + Vite + TailwindCSS
- **Features**:
  - Wallet connection (MetaMask)
  - Manual SOVR→ETH conversions
  - Monthly schedule management
  - Transaction history
  - Balance monitoring
  - Compliance tracking
- **Location**: `/workspace/sovr-bridge/`

## Deployment Instructions

### Step 1: Deploy Smart Contracts

1. **Install dependencies**:
   ```bash
   cd /workspace/sovr-bridge-contracts
   npm install
   ```

2. **Configure environment**:
   ```bash
   export PRIVATE_KEY="your_deployer_private_key"
   export BASESCAN_API_KEY="your_basescan_api_key"  # Optional, for verification
   ```

3. **Deploy to Base Network**:
   ```bash
   npm run deploy:base
   ```

4. **Verify contract** (optional):
   ```bash
   npx hardhat verify --network base <DEPLOYED_ADDRESS> 0x65e75d0fc656a2e81ef17e9a2a8da58d82390422
   ```

5. **Update frontend** with deployed bridge contract address:
   - Edit `/workspace/sovr-bridge/src/App.tsx`
   - Replace `BRIDGE_CONTRACT_ADDRESS` constant with your deployed address

### Step 2: Backend is Ready
- Database schema: DEPLOYED
- Edge functions: DEPLOYED
- Cron job: CONFIGURED (runs monthly)

### Step 3: Deploy Frontend

1. **Build frontend**:
   ```bash
   cd /workspace/sovr-bridge
   npm run build
   ```

2. **Deploy** using the deployment tool

3. **Test the deployment**:
   - Connect wallet on Base Network
   - Check SOVR balance
   - Create monthly schedule
   - Test manual conversion

## Configuration

### Contract Addresses
- **SOVR Token**: `0x65e75d0fc656a2e81ef17e9a2a8da58d82390422` (Base Network)
- **Uniswap V3 Router**: `0x2626664c2603336E57B271c5C0b26F421741e481` (Base Network)
- **SOVRBridge**: TO BE DEPLOYED

### Monthly Conversion Limits
- **Default Limit**: $10,000 USD worth of SOVR per month
- **Min Conversion**: $100 USD
- **Max Single Conversion**: $12,000 USD
- **Target for User**: $9,000 USD/month

### Compliance Thresholds
- **Travel Rule**: $3,000 USD (automatic logging)
- **KYC Requirements**: As per Coinbase requirements
- **Transaction Monitoring**: Real-time with compliance logs

## Security Features

### Smart Contract
- Pausable (emergency stop)
- ReentrancyGuard (prevent reentrancy attacks)
- Ownable (access control)
- Monthly limits (prevent over-spending)
- Per-transaction limits
- Authorized converter whitelist

### Backend
- Row Level Security (RLS) on all tables
- Service role key protection
- CORS headers configured
- Input validation
- Error handling

## Testing Checklist

Before going live, test:

1. **Wallet Connection**
   - [ ] MetaMask connects successfully
   - [ ] Network switch to Base works
   - [ ] Account balance loads correctly

2. **Token Operations**
   - [ ] SOVR balance displays correctly
   - [ ] ETH balance displays correctly
   - [ ] Approval transaction works
   - [ ] Conversion transaction executes

3. **Backend Integration**
   - [ ] Conversion tracking records in database
   - [ ] Compliance logs created for $3K+ conversions
   - [ ] Dashboard data loads correctly
   - [ ] Schedule creation works

4. **Monthly Automation**
   - [ ] Cron job is configured
   - [ ] Schedule updates correctly
   - [ ] Next execution date calculates properly

## Usage Instructions

### For End Users

1. **Initial Setup**:
   - Install MetaMask browser extension
   - Connect to Base Network
   - Add SOVR tokens to wallet (if not visible)

2. **Manual Conversion**:
   - Enter amount of SOVR to convert
   - Click "Convert Now"
   - Approve token spending (first time)
   - Confirm conversion transaction
   - Wait for confirmation

3. **Set Monthly Schedule**:
   - Click "Create Schedule"
   - Enter monthly target amount (e.g., 9000)
   - Confirm schedule creation
   - System will execute on 1st of each month

4. **Monitor Activity**:
   - View conversion history
   - Check statistics
   - Review compliance logs

## Maintenance

### Smart Contract Updates
- Contract is pausable for emergencies
- Owner can update monthly limits
- Emergency withdrawal function available

### Database
- Compliance logs retained for regulatory requirements
- Balance snapshots for monitoring
- Conversion history preserved

### Monitoring
- Check cron job execution monthly
- Review compliance logs regularly
- Monitor gas fees and slippage
- Track monthly conversion totals

## Troubleshooting

### Common Issues

1. **Conversion Fails**
   - Check SOVR balance is sufficient
   - Ensure approval was granted
   - Verify monthly limit not exceeded
   - Check network connection

2. **Schedule Not Executing**
   - Verify cron job is active
   - Check schedule is marked active
   - Review edge function logs

3. **Balance Not Showing**
   - Refresh page
   - Check network connection
   - Verify correct network (Base)
   - Re-connect wallet

## Support Resources

- **Base Network Explorer**: https://basescan.org
- **Uniswap V3 Docs**: https://docs.uniswap.org/
- **Base Docs**: https://docs.base.org/
- **Compliance Guidelines**: See `/workspace/docs/compliance_requirements.md`

## Important Notes

1. **Smart Contract Deployment**: The bridge contract MUST be deployed before using the frontend
2. **Coinbase Card Funding**: Requires separate integration with Coinbase APIs
3. **Compliance**: User is responsible for tax reporting and KYC requirements
4. **Security**: Never share private keys or seed phrases
5. **Gas Fees**: All transactions require ETH for gas on Base Network

## Next Steps After Deployment

1. Deploy SOVRBridge smart contract to Base Network
2. Update frontend with deployed contract address
3. Test full conversion flow
4. Set up monthly schedule
5. Monitor first automated conversion
6. Integrate Coinbase card funding (optional)
7. Set up compliance reporting (if required)

## Contact

For technical issues or questions about the system, refer to the research documents:
- `/workspace/docs/coinbase_bridge_research.md`
- `/workspace/docs/base_network_bridge_analysis.md`
- `/workspace/docs/compliance_requirements.md`
