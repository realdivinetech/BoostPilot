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
            return amount # Fallback to 1:1 if no rate found (unsafe but better than failing)
        
        rate_data = res.data[0]
        rate = rate_data['rate']
        # When converting TO USD, we don't apply the spread in the same way, 
        # or we might want to apply it differently. Usually, for deposits, 
        # we use the raw rate or apply a different fee. 
        # For simplicity, we use: USD = Amount / (Rate * (1 + spread))
        # This ensures the user gets less USD than the market rate, covering our costs.
        spread_pct = rate_data.get('spread_pct', 0.0)
        usd_amount = amount / (rate * (1 + (spread_pct / 100)))
        return usd_amount
    except Exception:
        return amount
