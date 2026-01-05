from supabase import create_client, Client
from config import SUPABASE_URL, SUPABASE_KEY

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

def get_price(usd_amount: float, target_currency: str):
    """
    Converts USD amount to target currency using fx_rates table.
    """
    if not target_currency or target_currency == 'USD':
        return usd_amount, 'USD'
    
    try:
        res = supabase.table("fx_rates").select("*").eq("target_currency", target_currency).execute()
        if not res.data:
            return usd_amount, 'USD'
        
        rate_data = res.data[0]
        rate = rate_data['rate']
        spread_pct = rate_data.get('spread_pct', 0.0)
        
        converted = usd_amount * rate * (1 + (spread_pct / 100))
        return converted, target_currency
    except Exception:
        return usd_amount, 'USD'

def convert_to_ngn(amount: float, from_currency: str):
    """
    Converts amount from from_currency to NGN using fx_rates table.
    """
    if not from_currency or from_currency == 'NGN':
        return amount
    
    try:
        # Get NGN rate (USD -> NGN)
        res_ngn = supabase.table("fx_rates").select("*").eq("target_currency", "NGN").execute()
        if not res_ngn.data:
            return amount # Fallback
        
        ngn_rate_data = res_ngn.data[0]
        ngn_rate = ngn_rate_data['rate']
        ngn_spread = ngn_rate_data.get('spread_pct', 0.0)

        if from_currency == 'USD':
            # USD -> NGN
            return amount * ngn_rate * (1 + (ngn_spread / 100))
        
        # Other -> USD -> NGN
        res_from = supabase.table("fx_rates").select("*").eq("target_currency", from_currency).execute()
        if not res_from.data:
            return amount
        
        from_rate_data = res_from.data[0]
        from_rate = from_rate_data['rate']
        from_spread = from_rate_data.get('spread_pct', 0.0)

        # Source -> USD
        usd_amount = amount / (from_rate * (1 + (from_spread / 100)))
        # USD -> NGN
        ngn_amount = usd_amount * ngn_rate * (1 + (ngn_spread / 100))
        return ngn_amount
    except Exception:
        return amount
