from supabase import create_client, Client
from config import SUPABASE_URL, SUPABASE_KEY
import logging
import time
import traceback
from typing import Optional, Any, Callable

logger = logging.getLogger(__name__)

supabase: Client = create_client(str(SUPABASE_URL or ""), str(SUPABASE_KEY or ""))

def safe_db_execute(query_builder: Any) -> Any:
    """
    Execute a Supabase query with detailed logging and error handling.
    Returns the response object, or None if an error occurs.
    """
    if query_builder is None:
        logger.error("safe_db_execute called with None query_builder")
        return None
        
    try:
        start_time = time.time()
        res = query_builder.execute()
        duration = time.time() - start_time
        
        # Log slow queries (e.g., > 1s)
        if duration > 1.0:
            logger.warning(f"Slow query detected: {duration:.2f}s")
            
        return res
    except Exception as e:
        logger.error(f"Database execution failed: {e}\n{traceback.format_exc()}")
        return None # Return None instead of raising to allow handlers to handle it gracefully

# Simple cache for FX rates to avoid excessive DB calls
_fx_cache = {}
_fx_cache_time = 0
CACHE_TTL = 300 # 5 minutes

def _get_fx_rate(target_currency: str):
    global _fx_cache, _fx_cache_time
    
    now = time.time()
    # If cache is empty or expired, try to refresh
    if not _fx_cache or (now - _fx_cache_time > CACHE_TTL):
        try:
            logger.info("Refreshing FX rates cache...")
            res = safe_db_execute(supabase.table("fx_rates").select("*"))
            if res and res.data:
                new_cache = {r['target_currency']: r for r in res.data}
                if new_cache:
                    _fx_cache = new_cache
                    _fx_cache_time = now
                    logger.info(f"FX cache refreshed with {len(_fx_cache)} rates.")
                else:
                    logger.warning("FX rates table is empty.")
            else:
                logger.error(f"Failed to fetch FX rates: {res.error if res and hasattr(res, 'error') else 'Unknown error'}")
        except Exception as e:
            logger.error(f"Error refreshing FX rates: {e}")
            
    return _fx_cache.get(target_currency)

def safe_float(value, default=0.0):
    """Safely convert a value to float, returning default if None or invalid."""
    if value is None:
        return default
    try:
        return float(value)
    except (ValueError, TypeError):
        return default

def quantize_money(value, places=2):
    """
    Round a money amount to `places` decimals using half-up rounding, the same
    convention the database numeric columns use. Money is handled as float
    through the bot, so every amount that crosses a payment boundary (invoice
    payload, stored pending reference, credits) must be rounded to its final
    precision first or the value the user is charged can drift from what the
    webhook later validates against.
    """
    from decimal import Decimal, ROUND_HALF_UP, InvalidOperation
    try:
        amount = Decimal(str(value))
        return float(amount.quantize(Decimal('1e-%d' % places), rounding=ROUND_HALF_UP))
    except (ValueError, TypeError, InvalidOperation, ArithmeticError):
        return safe_float(value, 0.0)

def is_valid_money(value, minimum=0):
    """
    True only when `value` is a finite number greater than `minimum`. Guards the
    private user's deposit input and promo credits from NaN/Inf/negative
    amounts, which otherwise reach gateway and credit calls as-is.
    """
    import math
    try:
        amount = float(value)
    except (ValueError, TypeError):
        return False
    return math.isfinite(amount) and amount > minimum

def get_price(usd_amount: float, target_currency: str, include_spread: bool = True):
    """
    Converts USD amount to target currency using fx_rates table.
    """
    if not target_currency or target_currency == 'USD':
        return usd_amount, 'USD'
    
    rate_data = _get_fx_rate(target_currency)
    if not rate_data:
        return usd_amount, 'USD'
        
    try:
        rate = rate_data['rate']
        spread_pct = rate_data.get('spread_pct', 0.0) if include_spread else 0.0
        
        converted = usd_amount * rate * (1 + (spread_pct / 100))
        return converted, target_currency
    except Exception:
        return usd_amount, 'USD'

def convert_to_usd(amount: float, from_currency: str, include_spread: bool = True):
    """
    Converts amount from from_currency to USD using fx_rates table.
    """
    if not from_currency or from_currency == 'USD':
        return amount
    
    rate_data = _get_fx_rate(from_currency)
    if not rate_data:
        return amount
        
    try:
        rate = rate_data['rate']
        spread_pct = rate_data.get('spread_pct', 0.0) if include_spread else 0.0

        # Source -> USD (Rate is USD -> Target, so divide)
        return amount / (rate * (1 + (spread_pct / 100)))
    except Exception:
        return amount

def convert_currency(amount: float, from_currency: str, to_currency: str, include_spread: bool = True):
    """
    Converts amount from from_currency to to_currency.
    """
    if from_currency == to_currency:
        return amount
        
    # Convert to USD first
    usd_amount = convert_to_usd(amount, from_currency, include_spread)
    
    # Convert from USD to target
    target_amount, _ = get_price(usd_amount, to_currency, include_spread)
    
    return target_amount
