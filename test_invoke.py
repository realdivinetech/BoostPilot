
import os
from supabase import create_client
from dotenv import load_dotenv

load_dotenv(dotenv_path='.env.local')
load_dotenv()

url = os.getenv("SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
key = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY")
bot_key = os.getenv("BOT_INTERNAL_KEY")

supabase = create_client(url, key)

print(f"URL: {url}")
print(f"Has Key: {bool(key)}")
print(f"Has Bot Key: {bool(bot_key)}")

payload = {
    "user_id": "e367faa8-ff77-444d-b895-bf7377203bfa", # Test user
    "service_id": 11348,
    "link": "https://example.com/test-python",
    "quantity": 100
}

try:
    print("Invoking place_order...")
    # Test different calling conventions
    res = supabase.functions.invoke("place_order", invoke_options={"body": payload, "headers": {"x-bot-key": bot_key}})
    print(f"Response (invoke_options): {res}")
except Exception as e:
    print(f"Error (invoke_options): {e}")

try:
    print("Invoking place_order (keyword args)...")
    res = supabase.functions.invoke("place_order", body=payload, headers={"x-bot-key": bot_key})
    print(f"Response (keyword args): {res}")
except Exception as e:
    print(f"Error (keyword args): {e}")
