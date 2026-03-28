CREATE TABLE virtual_cards (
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