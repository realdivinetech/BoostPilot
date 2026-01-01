import os
from dotenv import load_dotenv

# Load launcher-specific environment variables
load_dotenv()

BOT_TOKEN = os.getenv("BOT_TOKEN")
ADMIN_TELEGRAM_ID = os.getenv("ADMIN_TELEGRAM_ID")

# Parse ADMIN_IDS from env (comma-separated string)
admin_ids_str = os.getenv("ADMIN_IDS", "")
ADMIN_IDS = [int(i.strip()) for i in admin_ids_str.split(",") if i.strip()]
if not ADMIN_IDS and ADMIN_TELEGRAM_ID:
    try:
        ADMIN_IDS = [int(ADMIN_TELEGRAM_ID)]
    except (ValueError, TypeError):
        ADMIN_IDS = []

# Port for the BoostPilot bot subprocess
BOOST_BOT_PORT = int(os.getenv("BOOST_BOT_PORT", "9000"))

if not BOT_TOKEN:
    print("⚠️ Warning: BOT_TOKEN not found in environment for launcher.")
