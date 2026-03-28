-- Complete database setup for virtual card system
-- Run this in your SQL Editor to fix the 500 error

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