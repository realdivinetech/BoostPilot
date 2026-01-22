
import asyncio
import os
from dotenv import load_dotenv
from supabase import create_client, Client

# Load environment variables
load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

async def test_db():
    if not SUPABASE_URL or not SUPABASE_KEY:
        print("❌ SUPABASE_URL or SUPABASE_KEY not set")
        return

    print(f"Connecting to: {SUPABASE_URL}")
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

    try:
        # Test basic connection
        print("Testing basic connection...")
        res = supabase.table("users").select("count", count="exact").limit(1).execute() # type: ignore reportArgumentType

        print(f"✅ Connection successful. User count: {res.count}")

        # Test fetching a user (use a dummy ID)
        print("Testing fetch user...")
        res = supabase.table("users").select("*").eq("telegram_id", 12345).maybe_single().execute()
        print(f"Fetch user result type: {type(res)}")
        print(f"Fetch user result: {res}")
        if res is not None:
            print(f"✅ Fetch user successful. Data: {res.data}")
        else:
            print("❌ Fetch user returned None")

        # Test fetching an existing user to see the ID
        print("Testing fetch existing user...")
        res = supabase.table("users").select("id").limit(1).execute()
        if res.data:
            user_id = res.data[0]['id']
            print(f"✅ Found user ID: {user_id} (type: {type(user_id)})")
            
            # Now test using this ID in transactions
            print(f"Testing transactions with ID: {user_id}")
            tx_res = supabase.table("transactions").select("count", count="exact").eq("user_id", user_id).execute()  # type: ignore
            print(f"✅ Transactions count: {tx_res.count}")
        else:
            print("❌ No users found to test with")

    except Exception as e:
        print(f"❌ Database test failed: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test_db())
