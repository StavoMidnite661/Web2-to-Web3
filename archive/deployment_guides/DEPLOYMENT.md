# Web3/Web2 Bridge Deployment Guide

## Deployment Checklist

### Pre-Deployment
- [ ] Smart contract code reviewed and tested
- [ ] Database schema finalized
- [ ] Edge Functions tested locally
- [ ] Frontend built and tested
- [ ] Environment variables configured
- [ ] Stripe account configured (if using real cards)
- [ ] Sepolia testnet ETH available

### Deployment Steps

## 1. Database Deployment (Completed)

The database schema has been deployed to Supabase:
- Tables: users, transactions, virtual_cards, bridge_events, compliance_logs
- Row Level Security enabled
- Audit triggers configured
- Indexes created for performance

Database URL: `https://gikndmfrnstvyrtmwlun.supabase.co`

## 2. Edge Functions Deployment (Completed)

Three Edge Functions have been deployed:

### generate-card
**URL**: `https://gikndmfrnstvyrtmwlun.supabase.co/functions/v1/generate-card`
**Purpose**: Process blockchain transactions and generate Stripe virtual cards
**Status**: ✅ Active

### get-dashboard-data
**URL**: `https://gikndmfrnstvyrtmwlun.supabase.co/functions/v1/get-dashboard-data`
**Purpose**: Retrieve cross-domain dashboard data
**Status**: ✅ Active

### stripe-webhook
**URL**: `https://gikndmfrnstvyrtmwlun.supabase.co/functions/v1/stripe-webhook`
**Purpose**: Handle Stripe authorization webhooks
**Status**: ✅ Active

## 3. Smart Contract Deployment (Pending User Action)

The smart contract code is ready in `/workspace/smart-contracts/`.

### Prerequisites
1. Get Sepolia testnet ETH from faucet: https://sepoliafaucet.com/
2. Get Infura or Alchemy RPC URL for Sepolia
3. Get Etherscan API key for verification: https://etherscan.io/apis

### Deployment Commands

```bash
cd /workspace/smart-contracts

# Install dependencies
pnpm install

# Configure environment
cp .env.example .env

# Edit .env file with:
nano .env

# Add these values:
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_PROJECT_ID
DEPLOYER_PRIVATE_KEY=your_wallet_private_key_here
ETHERSCAN_API_KEY=your_etherscan_api_key_here

# Deploy to Sepolia testnet
pnpm run deploy:sepolia

# After deployment, copy the contract address from output
# Verify on Etherscan
npx hardhat verify --network sepolia <CONTRACT_ADDRESS>
```

### Post-Deployment
1. Save the contract address from deployment output
2. Update frontend configuration (see step 4)
3. Test contract interaction on Etherscan

## 4. Frontend Deployment

### Update Contract Address

The frontend is built and ready in `/workspace/web3-bridge-frontend/dist/`.

Before deploying, you MUST update the contract address:

1. After deploying the smart contract (step 3), copy the contract address
2. Update `/workspace/web3-bridge-frontend/src/App.tsx`:
   ```typescript
   const CONTRACT_ADDRESS = 'YOUR_DEPLOYED_CONTRACT_ADDRESS_HERE';
   ```
3. Rebuild the frontend:
   ```bash
   cd /workspace/web3-bridge-frontend
   pnpm run build
   ```

### Deploy to Web

The built files are in `/workspace/web3-bridge-frontend/dist/`.

Option A: Use the deployment tool
```bash
# From project root
deploy --dist_dir /workspace/web3-bridge-frontend/dist --project_name web3-bridge --project_type "WebApps"
```

Option B: Manual deployment to hosting provider

**Vercel**:
```bash
cd /workspace/web3-bridge-frontend
pnpm add -g vercel
vercel --prod
```

**Netlify**:
```bash
cd /workspace/web3-bridge-frontend
pnpm add -g netlify-cli
netlify deploy --prod --dir=dist
```

**Other Providers**:
Upload the contents of `dist/` folder to your hosting provider.

## 5. Configure Stripe Integration (Optional)

### For Test Mode (No Real Cards)

The system works without Stripe configuration, but won't generate real cards.

### For Production (Real Cards)

1. **Get Stripe API Keys**
   - Go to: https://dashboard.stripe.com/apikeys
   - Copy Secret Key (sk_test_... or sk_live_...)

2. **Enable Stripe Issuing**
   - Go to: https://dashboard.stripe.com/issuing
   - Complete onboarding process
   - Verify business information

3. **Configure Supabase**
   - Go to Supabase Dashboard: https://supabase.com/dashboard
   - Select project: gikndmfrnstvyrtmwlun
   - Go to Project Settings → Edge Functions
   - Add secret:
     ```
     Key: STRIPE_SECRET_KEY
     Value: sk_test_... (or sk_live_...)
     ```

4. **Configure Stripe Webhook**
   - Go to: https://dashboard.stripe.com/webhooks
   - Click "Add endpoint"
   - URL: `https://gikndmfrnstvyrtmwlun.supabase.co/functions/v1/stripe-webhook`
   - Select events:
     * issuing_authorization.request
     * issuing_authorization.created
     * issuing_card.created
   - Click "Add endpoint"
   - Copy "Signing secret" (whsec_...)
   - Add to Supabase secrets:
     ```
     Key: STRIPE_WEBHOOK_SECRET
     Value: whsec_...
     ```

5. **Test Integration**
   - Generate test card through application
   - Check Stripe Dashboard for card creation
   - Monitor webhook deliveries

## 6. Post-Deployment Testing

### Test Checklist

- [ ] Smart contract deployed and verified on Etherscan
- [ ] Frontend accessible and loads correctly
- [ ] MetaMask connection works
- [ ] Network detection works (prompts for Sepolia)
- [ ] Purchase card transaction succeeds
- [ ] Transaction appears on Etherscan
- [ ] Card generation completes (with or without Stripe)
- [ ] Dashboard shows transaction data
- [ ] Dashboard shows card data (if Stripe configured)
- [ ] Event timeline updates

### Testing Procedure

1. **Connect Wallet**
   - Open frontend URL
   - Click "Connect MetaMask"
   - Approve connection
   - Verify network is Sepolia

2. **Purchase Card**
   - Enter amount: 0.02 ETH
   - Click "Purchase Card"
   - Confirm transaction in MetaMask
   - Wait for confirmation
   - Verify transaction hash appears

3. **Check Blockchain**
   - Open Etherscan: https://sepolia.etherscan.io/
   - Search for transaction hash
   - Verify transaction confirmed
   - Check contract events

4. **Check Dashboard**
   - Refresh if needed
   - Verify transaction appears in history
   - Check statistics update
   - If Stripe configured, verify card appears

5. **Check Backend Logs**
   - Go to Supabase Dashboard
   - Edge Functions → Logs
   - Check generate-card function logs
   - Verify no errors

## 7. Monitoring and Maintenance

### Health Checks

Monitor these endpoints regularly:

1. **Smart Contract**
   - Check on Etherscan: https://sepolia.etherscan.io/address/<CONTRACT_ADDRESS>
   - Verify balance and recent transactions
   - Monitor for any suspicious activity

2. **Edge Functions**
   - Supabase Dashboard → Edge Functions
   - Check invocation counts
   - Monitor error rates
   - Review logs for issues

3. **Database**
   - Supabase Dashboard → Database
   - Check table sizes
   - Monitor query performance
   - Review compliance logs

4. **Stripe (if configured)**
   - Dashboard: https://dashboard.stripe.com/
   - Monitor card creations
   - Check authorization success rates
   - Review webhook deliveries

### Performance Monitoring

Track these metrics:

- **Transaction Time**: Blockchain confirmation to card generation
  - Target: <10 seconds after confirmation
  - Alert if >30 seconds

- **Success Rate**: Completed transactions / Total transactions
  - Target: >95%
  - Alert if <90%

- **API Response Time**: Edge Function execution time
  - Target: <3 seconds
  - Alert if >5 seconds

- **Authorization Decision Time** (if Stripe configured): Webhook response time
  - Target: <2 seconds (Stripe requirement)
  - Alert if consistently >1.5 seconds

### Backup and Recovery

1. **Database Backups**
   - Supabase provides automatic daily backups
   - Test restore procedure quarterly
   - Export compliance logs weekly

2. **Smart Contract**
   - Contract is immutable once deployed
   - Keep deployment scripts and config in version control
   - Document admin key holders and recovery procedures

3. **Configuration**
   - Backup all environment variables securely
   - Document API keys and recovery procedures
   - Store contract ABIs and addresses

## 8. Security Checklist

### Pre-Production

- [ ] Smart contract audited by professional auditor
- [ ] All private keys stored in hardware wallets
- [ ] Multi-signature wallet configured for admin operations
- [ ] Rate limiting implemented on Edge Functions
- [ ] API authentication tested
- [ ] Stripe webhook signature verification enabled
- [ ] Database Row Level Security policies verified
- [ ] Compliance logging tested
- [ ] Emergency pause procedure documented

### Production Operations

- [ ] Monitor for unusual transaction patterns
- [ ] Review compliance logs weekly
- [ ] Rotate API keys quarterly
- [ ] Test emergency pause procedure monthly
- [ ] Review access control logs
- [ ] Update dependencies for security patches
- [ ] Maintain incident response plan
- [ ] Regular security assessment

## 9. Troubleshooting

### Smart Contract Deployment Issues

**Error: Insufficient funds**
- Get more Sepolia ETH from faucet
- Check deployer wallet balance

**Error: Network mismatch**
- Verify RPC URL is correct for Sepolia
- Check network ID is 11155111

**Verification fails**
- Wait a few blocks after deployment
- Verify constructor arguments match
- Check Etherscan API key is valid

### Frontend Issues

**Contract not found**
- Verify CONTRACT_ADDRESS is correct
- Check network is Sepolia
- Ensure contract is deployed

**MetaMask connection fails**
- Check MetaMask is installed
- Try disconnecting and reconnecting
- Clear browser cache

**Transaction fails**
- Check gas price settings
- Verify sufficient ETH balance
- Check minimum payment threshold

### Backend Issues

**Edge Function errors**
- Check Supabase logs
- Verify environment variables
- Test function with curl

**Database errors**
- Check RLS policies
- Verify service role key
- Review table permissions

**Stripe integration issues**
- Verify API keys are correct
- Check Stripe account status
- Review webhook logs

## 10. Production Readiness

Before going to production:

1. **Legal and Compliance**
   - [ ] Terms of Service drafted
   - [ ] Privacy Policy published
   - [ ] KYC/AML procedures defined
   - [ ] Jurisdiction compliance verified
   - [ ] Insurance obtained

2. **Technical**
   - [ ] Load testing completed
   - [ ] Disaster recovery plan tested
   - [ ] Monitoring and alerting configured
   - [ ] Documentation complete
   - [ ] Support procedures defined

3. **Security**
   - [ ] Professional smart contract audit
   - [ ] Penetration testing completed
   - [ ] Bug bounty program launched
   - [ ] Incident response plan ready

## Support

For deployment issues:
- Check logs in Supabase Dashboard
- Review smart contract events on Etherscan
- Test Edge Functions with curl
- Verify environment variables

---

**Deployment Status**: ✅ Backend Ready | ⏳ Smart Contract Pending | ⏳ Frontend Pending Contract Address
