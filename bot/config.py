import os
from dotenv import load_dotenv

load_dotenv()

TELEGRAM_TOKEN = os.getenv("BOT_TOKEN")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")  # Use Service Role Key for Bot if bypassing RLS is needed for some ops
HELEKET_API_KEY = os.getenv("HELEKET_API_KEY")
ADMIN_TELEGRAM_ID = os.getenv("ADMIN_TELEGRAM_ID")
BOT_INTERNAL_KEY = os.getenv("BOT_INTERNAL_KEY")
WEB_APP_URL = os.getenv("WEB_APP_URL", "https://boost-pilot-three.vercel.app/miniapp")
WEBHOOK_URL = os.getenv("WEBHOOK_URL") # e.g. https://your-domain.com/webhook
PORT = int(os.getenv("PORT", "8080"))

if not TELEGRAM_TOKEN:
    raise ValueError("TELEGRAM_TOKEN is not set")
if not SUPABASE_URL:
    raise ValueError("SUPABASE_URL is not set")
if not SUPABASE_KEY:
    raise ValueError("SUPABASE_KEY is not set")
