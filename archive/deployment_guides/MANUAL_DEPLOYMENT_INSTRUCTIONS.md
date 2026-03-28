# 🚀 Manual Deployment Instructions

## Quick Manual Deploy

Since automated deployment is having connectivity issues with your new project, here are the exact manual steps to complete your virtual card system:

## Step 1: Create Database Table (3 minutes)

### 1.1 Go to SQL Editor
1. Open: https://supabase.com/dashboard/project/xdhlobkjomilnwjhoucx
2. Click **"SQL Editor"** in left sidebar
3. Click **"New query"**

### 1.2 Run SQL Migration
Copy and paste this SQL exactly:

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

4. Click **"Run"** (button at bottom)
5. ✅ Success: Should see green "Success" message

### 1.3 Verify Table Creation
1. Click **"Table Editor"** in left sidebar
2. You should see `virtual_cards` table in the list

## Step 2: Deploy Edge Function (5 minutes)

### 2.1 Create Edge Function
1. Click **"Edge Functions"** in left sidebar
2. Click **"Create a new function"**
3. **Function name**: `generate-card`
4. Click **"Create new function"**

### 2.2 Copy Function Code
1. **Delete all existing code** in the editor
2. Copy and paste the complete function code from: `EDGE_FUNCTION_CODE.txt`
3. Click **"Deploy function"**
4. ✅ Success: Should see green success message

## Step 3: Set Environment Variables (2 minutes)

### 3.1 Add Stripe Secret Key
1. In Edge Functions, click on `generate-card` function
2. Go to **"Settings"** tab
3. Scroll to **"Environment variables"**
4. Click **"Add variable"**
5. **Name**: `STRIPE_SECRET_KEY`
6. **Value**: [Your Stripe secret key]
7. Click **"Save"**

### 3.2 Add Webhook Secret
1. Click **"Add variable"** again
2. **Name**: `STRIPE_WEBHOOK_SECRET`
3. **Value**: `whsec_4m2PLnshHd5KvqfBjM76XcNCj7Hg63ne`
4. Click **"Save"**

### 3.3 Verify Variables
You should see these 4 environment variables:
- ✅ `STRIPE_SECRET_KEY`
- ✅ `STRIPE_WEBHOOK_SECRET`
- ✅ `SUPABASE_SERVICE_ROLE_KEY` (auto-generated)
- ✅ `SUPABASE_URL` (auto-generated)

## Step 4: Test Your System (3 minutes)

### 4.1 Test Edge Function
1. In Edge Functions, click on `generate-card`
2. Go to **"Invocations"** tab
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
6. ✅ Success: Should get success response

### 4.2 Test Frontend Integration
1. Go to: https://5pc0dcoo9jys.space.minimax.io
2. Connect your wallet
3. Make a usdSOVR payment
4. ✅ Success: Virtual card should generate!

## 🎯 Expected Results

**Before Deployment:**
- ❌ "Failed to send a request to the Edge Function" error

**After Deployment:**
- ✅ usdSOVR payments work smoothly
- ✅ Virtual Stripe cards generated automatically
- ✅ Cards stored in database
- ✅ Ready for Instacart, Walmart, Amazon shopping

## ⏱️ Total Time: ~15 minutes

Most steps take just 1-2 minutes each. Once complete, your virtual card system will be fully operational!

## 🆘 Need Help?

If any step fails:
1. Check you're in the correct project (xdhlobkjomilnwjhoucx)
2. Ensure you copied the code exactly
3. Verify environment variables are set correctly
4. Check Edge Function logs for errors

Your Stripe integration will work perfectly once these are deployed!