-- Migration: sovr_bridge_schema
-- Created at: 1763306712

-- SOVR Bridge Database Schema
-- Tables for tracking conversions, schedules, and compliance

-- Conversion transactions table
CREATE TABLE IF NOT EXISTS sovr_conversions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_wallet VARCHAR(42) NOT NULL,
    sovr_amount DECIMAL(20, 8) NOT NULL,
    eth_amount DECIMAL(20, 8) NOT NULL,
    tx_hash VARCHAR(66) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    conversion_type VARCHAR(20) NOT NULL DEFAULT 'manual',
    gas_fee DECIMAL(20, 8),
    slippage_percent DECIMAL(5, 2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    CONSTRAINT unique_tx_hash UNIQUE (tx_hash)
);

-- Monthly conversion schedules
CREATE TABLE IF NOT EXISTS conversion_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_wallet VARCHAR(42) NOT NULL,
    target_amount_usd DECIMAL(10, 2) NOT NULL,
    frequency VARCHAR(20) NOT NULL DEFAULT 'monthly',
    next_execution TIMESTAMP WITH TIME ZONE NOT NULL,
    is_active BOOLEAN DEFAULT true,
    max_slippage DECIMAL(5, 2) DEFAULT 1.0,
    min_eth_output DECIMAL(20, 8),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_execution TIMESTAMP WITH TIME ZONE,
    CONSTRAINT unique_user_wallet UNIQUE (user_wallet)
);

-- Compliance logs for regulatory reporting
CREATE TABLE IF NOT EXISTS compliance_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_wallet VARCHAR(42) NOT NULL,
    conversion_id UUID REFERENCES sovr_conversions(id),
    log_type VARCHAR(50) NOT NULL,
    amount_usd DECIMAL(10, 2),
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Coinbase card funding tracking
CREATE TABLE IF NOT EXISTS card_funding_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversion_id UUID REFERENCES sovr_conversions(id),
    card_id VARCHAR(100),
    eth_amount DECIMAL(20, 8) NOT NULL,
    usd_amount DECIMAL(10, 2),
    funding_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    coinbase_tx_id VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT
);

-- Balance snapshots for monitoring
CREATE TABLE IF NOT EXISTS balance_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_wallet VARCHAR(42) NOT NULL,
    sovr_balance DECIMAL(20, 8) NOT NULL,
    eth_balance DECIMAL(20, 8) NOT NULL,
    usd_value DECIMAL(10, 2),
    snapshot_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Row Level Security Policies
ALTER TABLE sovr_conversions ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversion_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE card_funding_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE balance_snapshots ENABLE ROW LEVEL SECURITY;

-- Allow both anon and service_role for edge function operations
CREATE POLICY "Allow insert for edge functions" ON sovr_conversions
    FOR INSERT WITH CHECK (auth.role() IN ('anon', 'service_role'));

CREATE POLICY "Allow read for edge functions" ON sovr_conversions
    FOR SELECT USING (auth.role() IN ('anon', 'service_role'));

CREATE POLICY "Allow schedule insert" ON conversion_schedules
    FOR INSERT WITH CHECK (auth.role() IN ('anon', 'service_role'));

CREATE POLICY "Allow schedule read/update" ON conversion_schedules
    FOR ALL USING (auth.role() IN ('anon', 'service_role'));

CREATE POLICY "Allow compliance logs" ON compliance_logs
    FOR ALL USING (auth.role() IN ('anon', 'service_role'));

CREATE POLICY "Allow card funding" ON card_funding_events
    FOR ALL USING (auth.role() IN ('anon', 'service_role'));

CREATE POLICY "Allow balance snapshots" ON balance_snapshots
    FOR ALL USING (auth.role() IN ('anon', 'service_role'));

-- Indexes for performance
CREATE INDEX idx_sovr_conversions_wallet ON sovr_conversions(user_wallet);
CREATE INDEX idx_sovr_conversions_status ON sovr_conversions(status);
CREATE INDEX idx_sovr_conversions_created ON sovr_conversions(created_at DESC);
CREATE INDEX idx_schedules_next_execution ON conversion_schedules(next_execution) WHERE is_active = true;
CREATE INDEX idx_schedules_wallet ON conversion_schedules(user_wallet);
CREATE INDEX idx_compliance_wallet ON compliance_logs(user_wallet);
CREATE INDEX idx_compliance_type ON compliance_logs(log_type);
CREATE INDEX idx_compliance_created ON compliance_logs(created_at);
CREATE INDEX idx_balance_wallet_time ON balance_snapshots(user_wallet, snapshot_at);

-- Function to update timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for conversion_schedules
CREATE TRIGGER update_schedules_updated_at
    BEFORE UPDATE ON conversion_schedules
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();;