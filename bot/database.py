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

def convert_to_usd(amount: float, from_currency: str):
    """
    Converts amount from from_currency to USD using fx_rates table.
    """
    if not from_currency or from_currency == 'USD':
        return amount
    
    try:
        res = supabase.table("fx_rates").select("*").eq("target_currency", from_currency).execute()
        if not res.data:
            return amount # Fallback
        
        rate_data = res.data[0]
        rate = rate_data['rate']
        spread_pct = rate_data.get('spread_pct', 0.0)

        # Source -> USD (Rate is USD -> Target, so divide)
        return amount / (rate * (1 + (spread_pct / 100)))
    except Exception:
        return amount
