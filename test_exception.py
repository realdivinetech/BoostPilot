
import os
from supabase import create_client
from dotenv import load_dotenv

load_dotenv(dotenv_path='.env.local')
load_dotenv()

url = os.getenv("NEXT_PUBLIC_SUPABASE_URL")
key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
bot_key = os.getenv("BOT_INTERNAL_KEY")

supabase = create_client(url, key)

# Using user: e367faa8-ff77-444d-b895-bf7377203bfa (NGN, balance 100)
# Using service: 11348 (rate 0.36 USD / 1000)
payload = {
    "user_id": "e367faa8-ff77-444d-b895-bf7377203bfa",
    "service_id": 11348,
    "quantity": 100,
    "link": "https://t.me/test_channel_123",
    "details": {"username": "test_channel_123"}
}

try:
    print("Invoking place_order...")
    res = supabase.functions.invoke("place_order", invoke_options={"body": payload, "headers": {"x-bot-key": bot_key}})
    print(f"Success Response: {res}")
except Exception as e:
    print(f"Caught Exception: {type(e)}")
    print(f"Message: {str(e)}")
    
    # Check for response body in the exception
    # supafunc (supabase-py's functions client) usually raises FunctionsHttpError
    # which might have context or response info.
    # It often has a .args that contains the body if it's not in .response
    if hasattr(e, 'response'):
        try:
            print(f"Response Body: {e.response.text}")
        except:
            pass
    
    # Try to find any other useful info
    for attr in ['status', 'code', 'message', 'details', 'hint', 'context']:
        if hasattr(e, attr):
            print(f"  {attr}: {getattr(e, attr)}")
