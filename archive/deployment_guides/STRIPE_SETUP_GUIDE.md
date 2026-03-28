# Stripe Virtual Card Webhook Setup Guide

## Overview
Your usdSOVR transaction went through on the blockchain, but failed at virtual card generation because your Supabase project was inactive. Here's how to complete the integration:

## Option 1: Deploy the Webhook Server (Recommended)

### 1. Deploy to Vercel/Railway/Render

#### Vercel Deployment:
```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
vercel --prod

# Set environment variables in Vercel dashboard:
# STRIPE_SECRET_KEY
# STRIPE_WEBHOOK_SECRET
```

#### Railway Deployment:
```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway deploy
```

### 2. Set Up Stripe Webhook in Dashboard

1. Go to https://dashboard.stripe.com/apis
2. Navigate to **Webhooks** → **Add endpoint**
3. Set endpoint URL to: `https://your-app.vercel.app/webhook`
4. Select these events:
   - `payment_intent.succeeded`
   - `charge.succeeded`
5. Copy the **Webhook Secret** to your `.env` file

### 3. Update Frontend

Modify your frontend to use the webhook approach instead of direct Edge Function calls:

```javascript
// In PurchaseCard.tsx, after transaction confirmation:
const txReceipt = await tx.wait();

// Instead of calling supabase.functions.invoke('generate-card')
// Set up webhook to handle card generation automatically

// You can display a success message:
setStatus('Payment received! Virtual card being generated...');
```

## Option 2: Wait for Supabase Project

If you prefer to use the original Supabase Edge Function approach:

1. Wait 10-15 minutes for your Supabase project to fully activate
2. I can then deploy the complete integration with:
   - `generate-card` Edge Function
   - `virtual_cards` database table
   - Full end-to-end card generation

## Option 3: Hybrid Approach

Use webhook for immediate functionality while we wait for Supabase:
1. Deploy webhook server now
2. Set up Stripe webhooks
3. Test end-to-end flow
4. Once Supabase is active, migrate to Edge Function approach

## Your Stripe Configuration

**Current Status:**
- ✅ STRIPE_SECRET_KEY: Available
- ✅ STRIPE_PUBLISHABLE_KEY: Available  
- ❌ STRIPE_WEBHOOK_SECRET: **Required for webhook setup**

## Testing the Integration

Once deployed:

1. **Test Transaction**: Make another small usdSOVR purchase
2. **Monitor Webhook**: Check your webhook server logs
3. **Verify Card Creation**: Check Stripe dashboard for new virtual cards
4. **Test Card Usage**: Try using the virtual card for purchases

## Support

If you encounter issues:
1. Check webhook server logs
2. Verify Stripe webhook configuration
3. Monitor Stripe dashboard for successful events
4. Test with small amounts first

The blockchain transaction flow is working perfectly - this just completes the Stripe virtual card generation step!