-- Migration: drop_and_recreate_schema
-- Created at: 1761883816

-- Drop existing tables if they exist
DROP TABLE IF EXISTS compliance_logs CASCADE;
DROP TABLE IF EXISTS bridge_events CASCADE;
DROP TABLE IF EXISTS virtual_cards CASCADE;
DROP TABLE IF EXISTS transactions CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Drop triggers and functions
DROP TRIGGER IF EXISTS update_users_updated_at ON users;
DROP TRIGGER IF EXISTS audit_transactions ON transactions;
DROP TRIGGER IF EXISTS audit_virtual_cards ON virtual_cards;
DROP FUNCTION IF EXISTS update_updated_at_column CASCADE;
DROP FUNCTION IF EXISTS log_compliance_event CASCADE;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table (Web3 addresses + traditional accounts)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wallet_address TEXT UNIQUE NOT NULL,
    email TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'::jsonb
);

-- Transactions table (blockchain + Stripe transaction IDs)
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    blockchain_tx_hash TEXT UNIQUE NOT NULL,
    amount_wei TEXT NOT NULL,
    amount_usd DECIMAL(20, 2),
    currency TEXT NOT NULL DEFAULT 'ETH',
    nonce INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    stripe_card_id TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    confirmed_at TIMESTAMP WITH TIME ZONE,
    metadata JSONB DEFAULT '{}'::jsonb
);

-- Virtual cards table (real card data + blockchain mapping)
CREATE TABLE virtual_cards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL,
    stripe_card_id TEXT UNIQUE NOT NULL,
    card_holder_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    spending_limit INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'usd',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    activated_at TIMESTAMP WITH TIME ZONE,
    last_used_at TIMESTAMP WITH TIME ZONE,
    metadata JSONB DEFAULT '{}'::jsonb
);

-- Bridge events table (audit trail)
CREATE TABLE bridge_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type TEXT NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL,
    blockchain_data JSONB,
    stripe_data JSONB,
    status TEXT NOT NULL,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'::jsonb
);

-- Compliance logs table (regulatory requirements)
CREATE TABLE compliance_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    actor TEXT NOT NULL,
    details JSONB NOT NULL,
    ip_address TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_users_wallet ON users(wallet_address);
CREATE INDEX idx_transactions_hash ON transactions(blockchain_tx_hash);
CREATE INDEX idx_transactions_user ON transactions(user_id);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_cards_user ON virtual_cards(user_id);
CREATE INDEX idx_cards_stripe ON virtual_cards(stripe_card_id);
CREATE INDEX idx_events_type ON bridge_events(event_type);
CREATE INDEX idx_events_transaction ON bridge_events(transaction_id);
CREATE INDEX idx_compliance_user ON compliance_logs(user_id);
CREATE INDEX idx_compliance_created ON compliance_logs(created_at);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to users table
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Audit trigger for compliance logging
CREATE OR REPLACE FUNCTION log_compliance_event()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT' OR TG_OP = 'UPDATE') THEN
        INSERT INTO compliance_logs (user_id, action, actor, details)
        VALUES (
            NEW.user_id,
            TG_OP || ' ' || TG_TABLE_NAME,
            current_user,
            jsonb_build_object(
                'table', TG_TABLE_NAME,
                'operation', TG_OP,
                'new_data', to_jsonb(NEW)
            )
        );
        RETURN NEW;
    ELSIF (TG_OP = 'DELETE') THEN
        INSERT INTO compliance_logs (user_id, action, actor, details)
        VALUES (
            OLD.user_id,
            TG_OP || ' ' || TG_TABLE_NAME,
            current_user,
            jsonb_build_object(
                'table', TG_TABLE_NAME,
                'operation', TG_OP,
                'old_data', to_jsonb(OLD)
            )
        );
        RETURN OLD;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Apply compliance audit triggers
CREATE TRIGGER audit_transactions AFTER INSERT OR UPDATE OR DELETE ON transactions
    FOR EACH ROW EXECUTE FUNCTION log_compliance_event();

CREATE TRIGGER audit_virtual_cards AFTER INSERT OR UPDATE OR DELETE ON virtual_cards
    FOR EACH ROW EXECUTE FUNCTION log_compliance_event();

-- Row Level Security Policies
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE virtual_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE bridge_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_logs ENABLE ROW LEVEL SECURITY;

-- Service role can do everything (for Edge Functions)
CREATE POLICY "Service role full access users" ON users
    FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role full access transactions" ON transactions
    FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role full access cards" ON virtual_cards
    FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role full access events" ON bridge_events
    FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role full access compliance" ON compliance_logs
    FOR ALL USING (auth.role() = 'service_role');
;