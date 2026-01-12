
import os
import requests
from dotenv import load_dotenv

load_dotenv(dotenv_path='.env.local')
load_dotenv()

url = os.getenv("NEXT_PUBLIC_SUPABASE_URL")
service_role_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
bot_key = os.getenv("BOT_INTERNAL_KEY")

# Extract project ref from URL
# https://slhabalxiecobkzbkiqd.supabase.co -> slhabalxiecobkzbkiqd
project_ref = url.split('//')[1].split('.')[0]
function_url = f"https://{project_ref}.functions.supabase.co/place_order"

payload = {
    "user_id": "e367faa8-ff77-444d-b895-bf7377203bfa",
    "service_id": 11348,
    "quantity": 100,
    "link": "https://t.me/test_channel_123",
    "details": {"username": "test_channel_123"}
}

headers = {
    "Content-Type": "application/json",
    "Authorization": f"Bearer {service_role_key}",
    "x-bot-key": bot_key
}

print(f"Invoking {function_url}...")
response = requests.post(function_url, json=payload, headers=headers)

print(f"Status Code: {response.status_code}")
print(f"Response Body: {response.text}")
