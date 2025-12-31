-- Add spent_balance to users table
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS spent_balance NUMERIC(15, 2) DEFAULT 0.00 CHECK (spent_balance >= 0);

-- Ensure all required fields exist on users
-- telegram_id, username, first_name, last_name, balance, spent_balance, last_seen
-- These already exist from previous migrations or initial schema.
