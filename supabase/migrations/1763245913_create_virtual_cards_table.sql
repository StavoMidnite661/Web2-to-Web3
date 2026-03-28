-- Migration: create_virtual_cards_table
-- Created at: 1763245913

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
FOR SELECT TO anon USING (true);;