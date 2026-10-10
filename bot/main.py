import logging
import uvicorn
import warnings
import datetime
from fastapi import FastAPI, Request, Response
from telegram import Update
from telegram.ext import (
    ApplicationBuilder,
    CommandHandler,
    ContextTypes,
    CallbackQueryHandler,
    MessageHandler,
    filters,
    Application,
)
from typing import Optional
from config import TELEGRAM_TOKEN, PORT, WEBHOOK_URL
from database import supabase, safe_db_execute
from handlers.onboarding import start_command
from handlers.general import (
    profile_command,
    help_command,
    menu_callback_handler,
    set_currency_callback,
    stale_menu_callback,
    unknown_text,
)
from handlers.registry import register as register_conversations
from handlers.wallet import balance_command, add_funds_prompt, create_payment_link, wallet_conv_handler
from handlers.orders import services_list, show_services_in_category, order_conv_handler, my_orders_command, search_conv_handler
from handlers.tickets import get_ticket_handler
from handlers.promo import promo_command, referral_command, promo_conv_handler

from contextlib import asynccontextmanager

# Enable logging
logging.basicConfig(
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    level=logging.INFO
)
logger = logging.getLogger(__name__)

# Global application instance
ptb_application: Optional[Application] = None
polling_updater = None

async def error_handler(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    logger.error(msg="Exception while handling an update:", exc_info=context.error)

@asynccontextmanager
async def lifespan(app: FastAPI):
    global ptb_application, polling_updater
    if not TELEGRAM_TOKEN:
        raise ValueError("TELEGRAM_TOKEN is not set")

    ptb_application = ApplicationBuilder().token(TELEGRAM_TOKEN).build()

    # Commands
    ptb_application.add_handler(CommandHandler("start", start_command))
    ptb_application.add_handler(CommandHandler("profile", profile_command))
    ptb_application.add_handler(CommandHandler("help", help_command))
    ptb_application.add_handler(CommandHandler("balance", balance_command))
    ptb_application.add_handler(CommandHandler("addfunds", add_funds_prompt))
    ptb_application.add_handler(CommandHandler("services", services_list))
    ptb_application.add_handler(CommandHandler("orders", my_orders_command))
    ptb_application.add_handler(CommandHandler("promo", promo_command))
    ptb_application.add_handler(CommandHandler("referral", referral_command))

    # Conversation Handlers
    ticket_conv_handler = get_ticket_handler()
    ptb_application.add_handler(wallet_conv_handler)
    ptb_application.add_handler(order_conv_handler)
    ptb_application.add_handler(promo_conv_handler)
    ptb_application.add_handler(ticket_conv_handler)
    ptb_application.add_handler(search_conv_handler)

    # Expose active conversations to cancel_active() so navigation screens
    # (menu, /start, browse lists) can abandon half-finished flows.
    register_conversations(wallet_conv_handler, order_conv_handler, promo_conv_handler, ticket_conv_handler, search_conv_handler)

    # Callback Queries
    ptb_application.add_handler(CallbackQueryHandler(menu_callback_handler, pattern="^menu_"))
    ptb_application.add_handler(CallbackQueryHandler(set_currency_callback, pattern="^set_currency_"))
    ptb_application.add_handler(CallbackQueryHandler(add_funds_prompt, pattern="^wallet_add_funds$"))
    ptb_application.add_handler(CallbackQueryHandler(create_payment_link, pattern="^pay_"))
    from handlers.tickets import ticket_menu, ticket_list
    ptb_application.add_handler(CallbackQueryHandler(ticket_menu, pattern="^ticket_menu$"))
    ptb_application.add_handler(CallbackQueryHandler(ticket_list, pattern="^ticket_list$"))
    from handlers.orders import show_subcategories, toggle_favorite
    ptb_application.add_handler(CallbackQueryHandler(show_subcategories, pattern="^plat_"))
    ptb_application.add_handler(CallbackQueryHandler(show_services_in_category, pattern="^cat_|^sub_"))
    ptb_application.add_handler(CallbackQueryHandler(toggle_favorite, pattern="^fav_"))
    from handlers.linking import link_confirm_callback
    ptb_application.add_handler(CallbackQueryHandler(link_confirm_callback, pattern="^linkok:"))

    # Catch-alls MUST be registered last: any button no longer wired to a
    # handler still gets feedback instead of an eternal spinner, and free
    # text outside every conversation gets a helpful reply.
    ptb_application.add_handler(CallbackQueryHandler(stale_menu_callback))
    ptb_application.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, unknown_text))

    ptb_application.add_error_handler(error_handler)

    # Initialize and start PTB
    await ptb_application.initialize()
    await ptb_application.start()

    # Set webhook if URL is provided, otherwise fall back to long polling so
    # the bot still responds when WEBHOOK_URL is missing.
    if WEBHOOK_URL:
        logger.info(f"Setting webhook to: {WEBHOOK_URL}")
        await ptb_application.bot.set_webhook(url=WEBHOOK_URL, drop_pending_updates=True)
    else:
        logger.warning("WEBHOOK_URL not set. Starting polling fallback instead.")
        polling_updater = ptb_application.updater
        if polling_updater is None:
            raise RuntimeError("Application built without updater; cannot start polling.")
        await polling_updater.start_polling(drop_pending_updates=True, allowed_updates=Update.ALL_TYPES)

    yield # FastAPI is running

    # Shutdown PTB (updater must stop before the application)
    if ptb_application:
        if polling_updater is not None and polling_updater.running:
            await polling_updater.stop()
        await ptb_application.stop()
        await ptb_application.shutdown()

# FastAPI app
app = FastAPI(lifespan=lifespan)

@app.post("/webhook")
async def webhook(request: Request):
    """
    Exposes a /webhook endpoint that receives Telegram updates from the Bot API 
    and passes them into the telegram.ext.Application instance.
    """
    global ptb_application
    if not ptb_application:
        logger.error("PTB Application not initialized")
        return {"status": "error", "message": "Application not initialized"}
    
    try:
        data = await request.json()
        if ptb_application and ptb_application.bot:
            update = Update.de_json(data, ptb_application.bot)
            
            # Extract user details
            user = update.effective_user
            if user:
                user_info = {
                    "id": user.id,
                    "username": user.username,
                    "first_name": user.first_name,
                    "last_name": user.last_name,
                }
                logger.info(f"User accessing mini-app: {user_info}")

                # Website deep-link flows (/start link_<code> or
                # /start login_<code>) must not pre-create a users row -
                # the claim RPCs own all row changes for these.
                skip_upsert = False
                if update.message and update.message.text:
                    parts = update.message.text.split(maxsplit=1)
                    if parts and parts[0] == "/start" and len(parts) > 1:
                        arg = parts[1].strip()
                        if arg.startswith("link_") or arg.startswith("login_"):
                            skip_upsert = True

                # Update user details to Supabase for mini-app identification without overwriting currency
                try:
                    if not skip_upsert:
                        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
                        # Check if user exists first to avoid overwriting settings
                        res = safe_db_execute(supabase.table("users").select("id, total_spent_usd, loyalty_tier").eq("telegram_id", user.id))

                        user_data = {
                            "telegram_id": user.id,
                            "username": user.username,
                            "first_name": user.first_name,
                            "last_name": user.last_name,
                            "last_seen": now
                        }

                        if res and res.data:
                            # Update existing user
                            existing_user = res.data[0]
                            total_spent = float(existing_user.get('total_spent_usd') or 0)

                            # Calculate expected tier (Synchronized with DB thresholds)
                            if total_spent >= 1000:
                                new_tier = 'gold'
                            elif total_spent >= 250:
                                new_tier = 'silver'
                            else:
                                new_tier = 'bronze'

                            if existing_user.get('loyalty_tier') != new_tier:
                                user_data["loyalty_tier"] = new_tier

                            safe_db_execute(supabase.table("users").update(user_data).eq("telegram_id", user.id))
                        else:
                            # Insert new user with default currency
                            user_data["currency"] = "USD"
                            user_data["loyalty_tier"] = "bronze"
                            # Generate a simple referral code if needed
                            user_data["referral_code"] = str(user.id)
                            safe_db_execute(supabase.table("users").insert(user_data))
                except Exception as db_err:
                    logger.error(f"Failed to update user info to database: {db_err}")

            # Process the update so the bot responds
            await ptb_application.process_update(update)
            
            return {"status": "ok"}
        else:
            return {"status": "error", "message": "Bot not initialized"}
    except Exception as e:
        logger.error(f"Error processing webhook update: {e}")
        return {"status": "error", "message": str(e)}

@app.get("/health")
async def health_check():
    return {"status": "ok"}

if __name__ == "__main__":
    # Start the FastAPI server
    logger.info(f"Starting server on port {PORT}")
    uvicorn.run(app, host="0.0.0.0", port=PORT)
