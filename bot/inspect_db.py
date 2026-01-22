
import asyncio
import os
from dotenv import load_dotenv
from supabase import create_client, Client
import sys

# Add parent directory to path to import database
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from database import safe_db_execute, supabase

async def test_inspect_db():
    print("--- Inspecting Database ---")
    
    # 1. Check settings table for gateways
    print("\n1. Checking 'settings' table for 'gateways'...")
    res = safe_db_execute(supabase.table("settings").select("*").eq("key", "gateways").maybe_single())
    if res:
        print(f"✅ Settings found: {res.data}")
        if res.data:
            print(f"Value type: {type(res.data.get('value'))}")
    else:
        print("❌ Settings not found or error")

    # 2. Check fx_rates table
    print("\n2. Checking 'fx_rates' table...")
    res = safe_db_execute(supabase.table("fx_rates").select("*"))
    if res:
        print(f"✅ FX Rates found: {len(res.data) if res.data else 0} rates")
        if res.data:
            for rate in res.data[:3]: # Show first 3
                print(f"  - {rate.get('target_currency')}: {rate.get('rate')}")
    else:
        print("❌ FX Rates not found or error")

    # 3. Check a user profile
    print("\n3. Checking a sample user profile...")
    res = safe_db_execute(supabase.table("users").select("*").limit(1))
    if res and res.data:
        user = res.data[0]
        print(f"✅ User found: {user.get('telegram_id')} ({user.get('username')})")
        print(f"  - ID: {user.get('id')}")
        print(f"  - Currency: {user.get('currency')}")
        print(f"  - Balance: {user.get('balance')}")
        
        # Test transactions for this user
        print(f"\n4. Checking transactions for user {user.get('id')}...")
        tx_res = safe_db_execute(supabase.table("transactions").select("*").eq("user_id", user.get('id')).limit(3))
        if tx_res:
            print(f"✅ Transactions found: {len(tx_res.data) if tx_res.data else 0}")
            for tx in (tx_res.data or []):
                print(f"  - {tx.get('type')}: {tx.get('amount')} {tx.get('currency')} ({tx.get('status')})")
        else:
            print("❌ Transactions error")
    else:
        print("❌ No users found")

if __name__ == "__main__":
    asyncio.run(test_inspect_db())
