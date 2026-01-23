-- Add index to referred_by to optimize referral count queries
CREATE INDEX IF NOT EXISTS idx_users_referred_by ON public.users(referred_by);

-- Also add index to user_id in transactions if not exists (for earnings calculation)
CREATE INDEX IF NOT EXISTS idx_transactions_user_id_type_status ON public.transactions(user_id, type, status);
