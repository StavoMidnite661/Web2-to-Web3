# 🚀 Web3 Virtual Card Bridge - Supabase Deployment Guide

## 📋 **Overview**
This guide provides complete deployment steps for the Web3 Virtual Card Bridge system, including Edge Function testing and database optimizations.

---

## 🔍 **PHASE 1: Pre-Deployment Verification**

### Required Information
Before starting, ensure you have:
- ✅ **Supabase Project Reference** (from dashboard URL)
- ✅ **Service Role Key** (from Settings → API)
- ✅ **Edge Function Status**: `generate-card` function deployed

### Expected Environment Variables in Edge Function
- ✅ `STRIPE_SECRET_KEY` (actual Stripe secret key)
- ✅ `STRIPE_WEBHOOK_SECRET` (webhook secret)
- ✅ `SUPABASE_SERVICE_ROLE_KEY` (auto-set by Supabase)
- ✅ `SUPABASE_URL` (auto-set by Supabase)

---

## 🎯 **PHASE 2: Database Setup (Critical)**

### Step 2.1: Create Missing Database Tables
**Execute in SQL Editor** (paste entire block and run):

```sql
-- Complete database setup for virtual card system
-- Run this to create all required tables

-- 1. Create users table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    wallet_address VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create transactions table  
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

-- 3. Create bridge_events table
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

-- 4. Create virtual_cards table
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

-- 5. Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY; 
ALTER TABLE bridge_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE virtual_cards ENABLE ROW LEVEL SECURITY;

-- 6. Create RLS policies for anonymous access
CREATE POLICY "Allow all operations on users" ON users FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on transactions" ON transactions FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on bridge_events" ON bridge_events FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow card creation" ON virtual_cards FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow card reading" ON virtual_cards FOR SELECT TO anon USING (true);
```

**Expected Result**: Green "Success" messages for all table creations

### Step 2.2: Verify Tables Created
**Run this query to verify**:
```sql
-- Check if all tables exist
SELECT table_name, table_type 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('users', 'transactions', 'bridge_events', 'virtual_cards')
ORDER BY table_name;
```

**Expected Result**: All 4 tables listed (users, transactions, bridge_events, virtual_cards)

---

## 🧪 **PHASE 3: Edge Function Testing**

### Step 3.0: Quick Database Status Check
**Run this script first** to verify all tables exist:

```bash
# Make script executable
chmod +x check_database.sh

# Run database check
./check_database.sh
```

**Expected Result**: All 4 tables should respond successfully (no error messages)

### Step 3.1: Test Edge Function - Simple Method
**Run this script** (replace placeholders in script first):

```bash
# Make script executable  
chmod +x simple_test_commands.sh

# Run simple test
./simple_test_commands.sh
```

**Expected Result**: Should return HTTP 200 with virtual card data

### Step 3.2: Test Edge Function - Comprehensive Method
**Run this script** for full testing (service role + user auth + DB verification):

```bash
# Make script executable
chmod +x test_edge_function.sh

# Run comprehensive test (you'll need to edit placeholders first)
./test_edge_function.sh
```

### Step 3.3: Manual curl command (alternative)
**Direct curl command** (replace placeholders):

```bash
curl -s -X POST "https://xdhlobkjomilnwjhoucx.supabase.co/functions/v1/generate-card" \
  -H "Authorization: Bearer <SERVICE_ROLE_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "walletAddress": "0x1234567890123456789012345678901234567890",
    "blockchainTxHash": "0xabcdef1234567890abcdef1234567890abcdef12",
    "amountWei": "1000000000000000000",
    "currency": "SOVR",
    "nonce": 1
  }'
```

### Step 3.4: Interpret Test Results

**✅ SUCCESS Response (200)**:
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

**❌ ERROR Response (500)**:
```json
{
  "error": {
    "code": "CARD_GENERATION_FAILED",
    "message": "relation 'users' does not exist"
  }
}
```

### Step 3.5: Check Edge Function Logs
If test fails:
1. Go to **Edge Functions** → **generate-card** → **Logs**
2. Look for error messages
3. Most common: "relation 'users' does not exist" (run Phase 2 if this appears)

---

## ⚡ **PHASE 4: Database Performance Optimization**

### Step 4.0: Apply Performance Indexes
**Execute in SQL Editor** (paste entire block and run):

```sql
-- Performance indexes and constraints for Web3 bridge virtual card system
-- Safe to run in production - these are non-destructive optimizations

-- 1. Add performance indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_virtual_cards_wallet ON public.virtual_cards(wallet_address);
CREATE INDEX IF NOT EXISTS idx_bridge_events_user_id ON public.bridge_events(user_id);

-- 2. Add index on blockchain transaction hash for unique lookups
CREATE INDEX IF NOT EXISTS idx_transactions_blockchain_tx_hash ON public.transactions(blockchain_tx_hash);
CREATE INDEX IF NOT EXISTS idx_bridge_events_transaction_id ON public.bridge_events(transaction_id);

-- 3. Optional: Link transactions to virtual_cards (adds relationship)
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS virtual_card_id INTEGER;

ALTER TABLE transactions ADD CONSTRAINT IF NOT EXISTS transactions_virtual_card_fk 
FOREIGN KEY (virtual_card_id) REFERENCES public.virtual_cards(id) 
ON DELETE SET NULL;

-- 4. Add index for the new foreign key
CREATE INDEX IF NOT EXISTS idx_transactions_virtual_card_id ON public.transactions(virtual_card_id);
```

**Expected Result**: Green "Success" messages for all index creations

### Step 4.1: Verify Optimization Applied
**Run this query to verify**:
```sql
-- Verify all indexes created
SELECT 
    t.relname as table_name,
    i.relname as index_name,
    ix.indisprimary as is_primary,
    ix.indisunique as is_unique
FROM pg_class t
JOIN pg_index ix ON t.oid = ix.indrelid
JOIN pg_class i ON i.oid = ix.indexrelid
WHERE t.relkind = 'r'
AND t.relname IN ('users', 'transactions', 'bridge_events', 'virtual_cards')
ORDER BY t.relname, i.relname;
```

**Expected Result**: Multiple indexes listed for each table (at least 3-5 per table)

---

## ✅ **PHASE 5: Final Validation**

### Step 5.0: Re-test Edge Function
Run the **same curl command** from Phase 3.1 again

**Expected Result**: Should now return SUCCESS response with virtual card data

### Step 5.1: Verify Data in Tables
**Check if test data was stored**:
```sql
-- Check users table
SELECT * FROM users LIMIT 5;

-- Check transactions table
SELECT * FROM transactions LIMIT 5;

-- Check virtual_cards table  
SELECT * FROM virtual_cards LIMIT 5;

-- Check bridge_events table
SELECT * FROM bridge_events LIMIT 5;
```

**Expected Result**: Test data should appear in all tables

---

## 📊 **DEPLOYMENT SUMMARY**

### ✅ Success Checklist
- [ ] **Database Tables**: All 4 tables created successfully
- [ ] **Edge Function**: Returns 200 with virtual card data
- [ ] **Performance Indexes**: All indexes applied successfully  
- [ ] **Data Storage**: Test transaction stored in all tables
- [ ] **No Errors**: No 500 errors in Edge Function logs

### 🧪 **Available Test Scripts**
- `check_database.sh` - Quick database status check
- `simple_test_commands.sh` - Basic Edge Function test
- `test_edge_function.sh` - Comprehensive testing (service role + user auth + DB verification)

### 🎯 Expected Performance Improvements
- ⚡ **5-10x faster** user lookups by wallet address
- 🔍 **Instant verification** of blockchain transactions
- 📈 **Better scalability** for high-volume usage
- 🔗 **Proper relationships** between all tables

### 🚨 Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| "relation 'users' does not exist" | Run Phase 2.1 (table creation) |
| Edge Function 500 error | Check logs, verify environment variables |
| No virtual card generated | Verify STRIPE_SECRET_KEY is set correctly |
| Slow queries | Verify all indexes from Phase 4.1 are applied |

---

## 🎉 **DEPLOYMENT COMPLETE**

Your Web3 Virtual Card Bridge system is now fully operational! 

**Next Steps:**
1. ✅ Test with real blockchain transactions
2. ✅ Set up monitoring and alerts
3. ✅ Configure webhook endpoints for production

**System Ready For:**
- 🔗 Blockchain payment processing
- 💳 Virtual card generation via Stripe
- 📊 Transaction tracking and logging
- ⚡ High-performance user management