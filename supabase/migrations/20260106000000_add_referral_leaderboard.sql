-- Create a function to get the referral leaderboard
CREATE OR REPLACE FUNCTION get_referral_leaderboard(limit_count INT DEFAULT 5)
RETURNS TABLE (
    user_id UUID,
    username TEXT,
    first_name TEXT,
    photo_url TEXT,
    referral_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        u.id as user_id,
        u.username,
        COALESCE(u.first_name, 'Pilot') as first_name,
        COALESCE(u.photo_url, '') as photo_url,
        COUNT(r.id)::BIGINT as referral_count
    FROM 
        public.users u
    LEFT JOIN 
        public.users r ON r.referred_by = u.id
    GROUP BY 
        u.id
    HAVING 
        COUNT(r.id) > 0
    ORDER BY 
        referral_count DESC
    LIMIT limit_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
