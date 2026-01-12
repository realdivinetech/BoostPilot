
import os
from supabase import create_client
from dotenv import load_dotenv

load_dotenv(dotenv_path='.env.local')
load_dotenv()

url = os.getenv("NEXT_PUBLIC_SUPABASE_URL")
key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
bot_key = os.getenv("BOT_INTERNAL_KEY")

supabase = create_client(url, key)

payload = {
    "user_id": "e367faa8-ff77-444d-b895-bf7377203bfa",
    "service_id": 11348,
    "link": "https://example.com/test-python",
    "quantity": 1
}

try:
    print("Invoking place_order...")
    res = supabase.functions.invoke("place_order", invoke_options={"body": payload, "headers": {"x-bot-key": bot_key}})
    print(f"Success: {res}")
except Exception as e:
    print(f"Caught Exception: {type(e)}")
    if hasattr(e, 'to_dict'):
        print(f"to_dict(): {e.to_dict()}")
    if hasattr(e, 'message'):
        print(f"message: {e.message}")
    if hasattr(e, 'status'):
        print(f"status: {e.status}")
