# Supabase Manual Deployment Walkthrough

## Overview
You need to deploy 2 components to your Supabase project (https://xdhlobkjomilnwjhoucx.supabase.co):

1. **Database Table**: `virtual_cards` table to store Stripe card records
2. **Edge Function**: `generate-card` function to handle Stripe virtual card creation

## Step 1: Create the Database Table

### 1.1 Access Your Supabase Dashboard
- Go to: https://supabase.com/dashboard
- Sign in to your account
- Select your project: **xdhlobkjomilnwjhoucx**

### 1.2 Run the SQL Migration
1. In the left sidebar, click on **"SQL Editor"**
2. Click **"New query"**
3. Copy and paste this SQL:

```sql
-- Create virtual_cards table for storing Stripe card records
CREATE TABLE IF NOT EXISTS virtual_cards (
    id SERIAL PRIMARY KEY,
    wallet_address VARCHAR(255) NOT NULL,
    blockchain_tx_hash VARCHAR(255) NOT NULL,
    stripe_card_id VARCHAR(255) NOT NULL,
    stripe_cardholder_id VARCHAR(255),
    amount_usd DECIMAL(10,2) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    nonce INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(blockchain_tx_hash)
);

-- Enable RLS (Row Level Security)
ALTER TABLE virtual_cards ENABLE ROW LEVEL SECURITY;

-- Create policy to allow anonymous access for card creation
CREATE POLICY "Allow card creation" ON virtual_cards
FOR INSERT TO anon WITH CHECK (true);

-- Create policy to allow reading cards by wallet address
CREATE POLICY "Allow card reading" ON virtual_cards
FOR SELECT TO anon USING (true);
```

4. Click **"Run"** to execute the SQL
5. You should see a success message confirming the table was created

### 1.3 Verify Table Creation
- Go to **"Table Editor"** in the left sidebar
- You should see a table named `virtual_cards` in the list

## Step 2: Deploy the Edge Function

### 2.1 Access Edge Functions
1. In your Supabase dashboard, click on **"Edge Functions"** in the left sidebar
2. Click **"Create a new function"**

### 2.2 Create the generate-card Function
1. **Function name**: `generate-card`
2. **Function type**: **"Edge Function"**
3. Click **"Create new function"**

### 2.3 Copy the Edge Function Code
1. You'll see an editor with starter code
2. **Delete all the existing code**
3. Copy and paste the complete Edge Function code from this file:
   - File: `/workspace/supabase/functions/generate-card/index.ts`

### 2.4 Save the Function
1. Click **"Deploy function"** button
2. Wait for deployment to complete (you'll see a success message)

## Step 3: Configure Environment Variables

### 3.1 Add Stripe Secret Key
1. In the Edge Functions section, click on your `generate-card` function
2. Go to the **"Settings"** tab
3. Scroll down to **"Environment variables"**
4. Click **"Add variable"**
5. **Name**: `STRIPE_SECRET_KEY`
6. **Value**: `[Your Stripe Secret Key]`
7. Click **"Save"**

### 3.2 Add Webhook Secret (Now Available!)
1. Click **"Add variable"** again
2. **Name**: `STRIPE_WEBHOOK_SECRET`
3. **Value**: `whsec_4m2PLnshHd5KvqfBjM76XcNCj7Hg63ne`
4. Click **"Save"**

### 3.3 Verify Environment Variables
Make sure you have these 4 environment variables set:
- `STRIPE_SECRET_KEY` ✅ (your Stripe secret key)
- `STRIPE_WEBHOOK_SECRET` ✅ (just added)
- `SUPABASE_SERVICE_ROLE_KEY` ✅ (automatically available)
- `SUPABASE_URL` ✅ (automatically available)

## Step 4: Test the Integration

### 4.1 Test Edge Function
1. In your Edge Functions section, click on `generate-card`
2. Go to the **"Invocations"** tab
3. Click **"Send test request"**
4. Use this test payload:

```json
{
  "walletAddress": "0x1234567890123456789012345678901234567890",
  "blockchainTxHash": "0xabcdef1234567890abcdef1234567890abcdef12",
  "amountWei": "1000000000000000000",
  "currency": "SOVR",
  "nonce": 1
}
```

5. Click **"Send"**
6. You should get a successful response

### 4.2 Test Frontend Integration
1. Go to your frontend: https://5pc0dcoo9jys.space.minimax.io
2. Connect your wallet
3. Make a test usdSOVR payment
4. Check the browser console for any errors
5. The virtual card should be generated successfully!

## Step 5: Optional - Setup Stripe Webhook

If you want real-time webhook notifications:

### 5.1 Configure Stripe Webhook
1. Go to your Stripe Dashboard: https://dashboard.stripe.com
2. Click **"Developers"** → **"Webhooks"**
3. Click **"Add endpoint"**
4. **Endpoint URL**: `https://xdhlobkjomilnwjhoucx.supabase.co/functions/v1/generate-card`
5. **Events to send**: Select all events
6. Click **"Add endpoint"**

### 5.2 Verify Webhook
1. Copy the webhook signing secret from Stripe
2. Update the `STRIPE_WEBHOOK_SECRET` environment variable if needed

## Troubleshooting

### If Edge Function Deployment Fails:
- Make sure you copied the code exactly as provided
- Check for any syntax errors in the code
- Try deploying again

### If Test Request Fails:
- Check that environment variables are set correctly
- Verify the `virtual_cards` table was created
- Check the Edge Function logs in Supabase

### If Frontend Still Shows Error:
- Clear browser cache
- Check browser console for specific error messages
- Verify Supabase project URL is correct in frontend code

## Success Indicators

✅ **Database**: `virtual_cards` table exists in Table Editor
✅ **Edge Function**: `generate-card` function deployed and accessible
✅ **Environment Variables**: All 4 variables set correctly
✅ **Test**: Test request returns successful response
✅ **Frontend**: usdSOVR payments generate virtual cards

Once all these are complete, your virtual card generation system will be fully operational!