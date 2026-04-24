import os
import warnings
from dotenv import load_dotenv

# Silence PTB User Warnings about per_message=False/True configuration
# These warnings are triggered when ConversationHandler is instantiated in handlers
try:
    from telegram.warnings import PTBUserWarning
    warnings.filterwarnings("ignore", category=PTBUserWarning)
except ImportError:
    pass

load_dotenv()

TELEGRAM_TOKEN = os.getenv("BOT_TOKEN")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")  # Use Service Role Key for Bot if bypassing RLS is needed for some ops
HELEKET_API_KEY = os.getenv("HELEKET_API_KEY")
HELEKET_SHOP_ID = os.getenv("HELEKET_SHOP_ID")
HELEKET_MERCHANT_ID = os.getenv("HELEKET_MERCHANT_ID")
KORAPAY_SECRET_KEY = os.getenv("KORAPAY_SECRET_KEY")
KORAPAY_PUBLIC_KEY = os.getenv("KORAPAY_PUBLIC_KEY")
KORAPAY_ENCRYPTION_KEY = os.getenv("KORAPAY_ENCRYPTION_KEY")
ADMIN_TELEGRAM_ID = os.getenv("ADMIN_TELEGRAM_ID")
try:
    ADMIN_TELEGRAM_ID = int(ADMIN_TELEGRAM_ID) if ADMIN_TELEGRAM_ID else None
except ValueError:
    pass
BOT_INTERNAL_KEY = os.getenv("BOT_INTERNAL_KEY")
WEB_APP_URL = os.getenv("WEB_APP_URL", "https://boost-pilot-three.vercel.app/miniapp")
_webhook_url = os.getenv("WEBHOOK_URL")
if _webhook_url and not _webhook_url.startswith(("http://", "https://")):
    WEBHOOK_URL = f"https://{_webhook_url}"
else:
    WEBHOOK_URL = _webhook_url

PORT = int(os.getenv("PORT", "8080"))

# VALIDATION: Ensure all required environment variables are set
if not TELEGRAM_TOKEN:
    raise ValueError("TELEGRAM_TOKEN is not set")
if not SUPABASE_URL:
    raise ValueError("SUPABASE_URL is not set")
if not SUPABASE_KEY:
    raise ValueError("SUPABASE_KEY is not set")
# BOT_INTERNAL_KEY validation - warn if not set or too short
if not BOT_INTERNAL_KEY:
    import warnings
    warnings.warn(
        "BOT_INTERNAL_KEY is not set. Order placement via Edge Functions will fail. "
        "Set BOT_INTERNAL_KEY in your environment.",
        UserWarning
    )
elif len(BOT_INTERNAL_KEY) < 32:
    import warnings
    warnings.warn(
        "BOT_INTERNAL_KEY is shorter than 32 characters. This is insecure for production.",
        UserWarning
    )

# WEBHOOK validation - warn if not set
if not WEBHOOK_URL:
    import warnings
    warnings.warn(
        "WEBHOOK_URL is not set. Bot will use polling mode (less efficient). "
        "For production, set WEBHOOK_URL to enable webhook mode.",
        UserWarning
    )

