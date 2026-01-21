-- Migration to add Korapay to payment gateway enum
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_gateway') THEN
        CREATE TYPE payment_gateway AS ENUM ('heleket', 'ton', 'ethereum', 'polygon', 'bsc', 'solana', 'korapay');
    ELSE
        ALTER TYPE payment_gateway ADD VALUE IF NOT EXISTS 'korapay';
    END IF;
END $$;
