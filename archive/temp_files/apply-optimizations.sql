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

-- 5. Verify table structure and existing constraints
SELECT table_name, index_name, indexdef 
FROM pg_indexes 
WHERE schemaname = 'public' 
AND tablename IN ('users', 'transactions', 'bridge_events', 'virtual_cards')
ORDER BY tablename, indexname;