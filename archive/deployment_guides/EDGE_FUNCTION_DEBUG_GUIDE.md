# 🔧 Edge Function 500 Error Debug Guide

## 🚨 Current Status: HTTP 500 Error

Your test shows:
- **Status**: 500 Internal Server Error
- **Response**: `[object Object]` (unhandled error)
- **Issue**: Server-side code problem

## Step 1: Check Edge Function Logs (2 minutes)

### 1.1 Access Logs
1. Go to: https://supabase.com/dashboard/project/xdhlobkjomilnwjhoucx
2. Click **"Edge Functions"** in left sidebar
3. Click on your **`generate-card`** function
4. Click **"Logs"** tab

### 1.2 Find the Error
Look for recent log entries with:
- Timestamp around when you tested
- Red error messages
- Stack traces

**Common errors to look for:**
- `ReferenceError: something is not defined`
- `TypeError: Cannot read property of undefined`
- `SyntaxError: unexpected token`
- Database connection errors

## Step 2: Check Prerequisites (3 minutes)

### 2.1 Verify Environment Variables
In your Edge Function settings, make sure these are set:
- ✅ `STRIPE_SECRET_KEY` (your actual Stripe key)
- ✅ `STRIPE_WEBHOOK_SECRET` (the webhook secret we provided)
- ✅ `SUPABASE_SERVICE_ROLE_KEY` (auto-set)
- ✅ `SUPABASE_URL` (auto-set)

### 2.2 Verify Database Table
1. Go to **"Table Editor"**
2. Check if `virtual_cards` table exists
3. If not, run the SQL migration first

## Step 3: Fix Common Issues

### Issue A: Missing Tables
**Error**: "relation 'users' does not exist"
**Fix**: The function expects `users`, `transactions`, `bridge_events` tables

**Solution**: Run this SQL in SQL Editor:
```sql
-- Create users table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    wallet_address VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create transactions table  
CREATE TABLE IF NOT EXISTS transactions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    blockchain_tx_hash VARCHAR(255) UNIQUE NOT NULL,
    amount_wei VARCHAR(255) NOT NULL,
    amount_usd DECIMAL(10,2) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    nonce INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending',
    stripe_card_id VARCHAR(255),
    metadata JSONB,
    confirmed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create bridge_events table
CREATE TABLE IF NOT EXISTS bridge_events (
    id SERIAL PRIMARY KEY,
    event_type VARCHAR(50) NOT NULL,
    user_id INTEGER REFERENCES users(id),
    transaction_id INTEGER REFERENCES transactions(id),
    blockchain_data JSONB,
    stripe_data JSONB,
    status VARCHAR(20) DEFAULT 'pending',
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY; 
ALTER TABLE bridge_events ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Allow all operations on users" ON users FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on transactions" ON transactions FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on bridge_events" ON bridge_events FOR ALL TO anon USING (true) WITH CHECK (true);
```

### Issue B: Environment Variable Format
**Error**: `STRIPE_SECRET_KEY` not set or incorrect format
**Fix**: Double-check the Stripe key format

### Issue C: Function Code Issues
If logs show syntax errors, try redeploying the function with the exact code.

## Step 4: Re-test (1 minute)

After fixing the issues:
1. Click **"Send test request"** again
2. Use the same test data:
```json
{
  "walletAddress": "0x1234567890123456789012345678901234567890",
  "blockchainTxHash": "0xabcdef1234567890abcdef1234567890abcdef12",
  "amountWei": "1000000000000000000",
  "currency": "SOVR",
  "nonce": 1
}
```

## ✅ Expected Success Response

```json
{
  "data": {
    "success": true,
    "transactionId": 123,
    "userId": 456,
    "stripeCard": {
      "id": "ic_abc123...",
      "status": "active", 
      "last4": "4242"
    },
    "message": "Virtual card generated successfully"
  }
}
```

## 🆘 Still Having Issues?

1. **Check logs again** - Look for the exact error message
2. **Verify all tables exist** - The function needs users, transactions, bridge_events, and virtual_cards
3. **Check environment variables** - Make sure STRIPE_SECRET_KEY is your real Stripe key
4. **Try simpler test** - Use minimal request data first

Once this test passes, your usdSOVR payments will generate virtual cards perfectly!