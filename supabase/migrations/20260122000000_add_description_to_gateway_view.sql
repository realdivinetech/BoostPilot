-- Drop existing view first because we are changing column structure
DROP VIEW IF EXISTS gateway_status_view;

-- Update gateway_status_view to include description
CREATE VIEW gateway_status_view AS
SELECT
  pg.id,
  pg.name,
  pg.display_name,
  pg.description,
  pg.status,
  pg.enabled,
  pg.fee_percentage,
  pg.fixed_fee_cents,
  pg.display_order,
  COALESCE(gds.transaction_count, 0) as today_transactions,
  COALESCE(gds.total_volume_cents, 0) as today_volume_usd,
  COALESCE(gds.failed_count, 0) as today_failed,
  gl.daily_limit_cents,
  gl.transaction_limit_cents,
  pg.updated_at
FROM payment_gateways pg
LEFT JOIN gateway_daily_stats gds ON pg.id = gds.gateway_id AND gds.date = CURRENT_DATE
LEFT JOIN gateway_limits gl ON pg.id = gl.gateway_id
ORDER BY pg.display_order;

-- Drop existing function first because we are changing return type
DROP FUNCTION IF EXISTS get_active_gateways();

-- Update get_active_gateways function to include description
CREATE FUNCTION get_active_gateways()
RETURNS TABLE(
  id UUID,
  name payment_gateway,
  display_name VARCHAR,
  description TEXT,
  fee_percentage DECIMAL,
  min_transaction DECIMAL,
  max_transaction DECIMAL,
  icon_url VARCHAR
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    pg.id,
    pg.name,
    pg.display_name,
    pg.description,
    pg.fee_percentage,
    (pg.min_transaction_cents::DECIMAL / 100),
    (pg.max_transaction_cents::DECIMAL / 100),
    pg.icon_url
  FROM payment_gateways pg
  WHERE pg.enabled = true AND pg.show_in_ui = true
  ORDER BY pg.display_order;
END;
$$ LANGUAGE plpgsql;
