import os
from dotenv import load_dotenv

load_dotenv()

TELEGRAM_TOKEN = os.getenv("BOT_TOKEN")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")  # Use Service Role Key for Bot if bypassing RLS is needed for some ops
HELEKET_API_KEY = os.getenv("HELEKET_API_KEY")
HELEKET_SHOP_ID = os.getenv("HELEKET_SHOP_ID")
HELEKET_MERCHANT_ID = os.getenv("HELEKET_MERCHANT_ID")
ADMIN_TELEGRAM_ID = os.getenv("ADMIN_TELEGRAM_ID")
BOT_INTERNAL_KEY = os.getenv("BOT_INTERNAL_KEY")
WEB_APP_URL = os.getenv("WEB_APP_URL", "https://boost-pilot-three.vercel.app/miniapp")
_webhook_url = os.getenv("WEBHOOK_URL")
if _webhook_url and not _webhook_url.startswith(("http://", "https://")):
    WEBHOOK_URL = f"https://{_webhook_url}"
else:
    WEBHOOK_URL = _webhook_url

PORT = int(os.getenv("PORT", "8080"))

if not TELEGRAM_TOKEN:
    raise ValueError("TELEGRAM_TOKEN is not set")
if not SUPABASE_URL:
    raise ValueError("SUPABASE_URL is not set")
if not SUPABASE_KEY:
    raise ValueError("SUPABASE_KEY is not set")
