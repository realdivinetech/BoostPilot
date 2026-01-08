from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes
from database import supabase
import logging
from datetime import datetime, timezone
from config import WEB_APP_URL

logger = logging.getLogger(__name__)

async def start_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    /start command handler.
    Upserts the user into the database and shows the main menu.
    """
    user = update.effective_user
    
    if not user:
        return

    telegram_id = user.id
    username = user.username or ""
    first_name = user.first_name or ""
    last_name = user.last_name or ""
    
    # Upsert user
    try:
        # Check for deep link or referral in args
        start_param = context.args[0] if context.args else None
        referrer_id = None
        
        if start_param:
            # Check if it's a referral code (usually just a string or number, not starting with svc_, ticket_, etc.)
            is_deep_link = any(start_param.startswith(prefix) for prefix in ['svc_', 'ticket_', 'history', 'refills', 'account', 'favorites', 'services'])
            
            if not is_deep_link:
                try:
                    ref_res = supabase.table("users").select("id").eq("referral_code", start_param).execute()
                    if ref_res.data:
                        referrer_id = ref_res.data[0]['id']
                except Exception as e:
                    logger.error(f"Error resolving referral code: {e}")

        data = {
            "telegram_id": telegram_id,
            "username": username,
            "first_name": first_name,
            "last_name": last_name,
            "last_seen": datetime.now(timezone.utc).isoformat(),
        }
        
        # Check if user exists to handle first-time welcome vs return
        existing_user = supabase.table("users").select("id").eq("telegram_id", telegram_id).execute()
        is_new_user = not existing_user.data

        if is_new_user:
            data["currency"] = "USD"
            if referrer_id:
                data["referred_by"] = referrer_id
            
            # For new users, we also set created_at explicitly if needed, 
            # but DB default handles it. Upsert will handle both cases.
            supabase.table("users").upsert(data, on_conflict="telegram_id").execute()
            logger.info(f"New user created: {telegram_id} ({username})")
            
            welcome_text = (
                f"👋 **Welcome to BoostPilot, {first_name}!** 🚀\n"
                f"━━━━━━━━━━━━━━━━━━━━━━\n"
                f"I am your personal **Social Media Growth Assistant**. I'll help you boost your online presence instantly and safely!\n\n"
                f"🔥 **Why Choose BoostPilot?**\n"
                f"• ⚡ **Instant Delivery** on most services\n"
                f"• 💎 **Premium Quality** high-retention users\n"
                f"• 💰 **Best Prices** in the market\n"
                f"• 🛠 **24/7 Support** via our ticket system\n\n"
                f"👇 **Select an option below to get started:**"
            )
        else:
            # For returning users, just update their details and last_seen
            supabase.table("users").upsert(data, on_conflict="telegram_id").execute()
            logger.info(f"User returned: {telegram_id} ({username})")
            welcome_text = (
                f"👋 **Welcome back, {first_name}!** 🚀\n"
                f"━━━━━━━━━━━━━━━━━━━━━━\n"
                f"Ready to skyrocket your social media today? Your assistant is active and ready to serve!"
            )

        # Adjust Launch URL if there's a deep link parameter
        launch_url = WEB_APP_URL
        if start_param and any(start_param.startswith(prefix) for prefix in ['svc_', 'ticket_', 'history', 'refills', 'account', 'favorites', 'services']):
            launch_url = f"{WEB_APP_URL}?startapp={start_param}"

        # Main Menu Keyboard
        keyboard = [
            [
                InlineKeyboardButton("🛒 Launch Full Mini App", web_app={"url": launch_url}), # type: ignore
            ],
            [
                InlineKeyboardButton("🛍 Services", callback_data="menu_services"),
                InlineKeyboardButton("💰 Wallet", callback_data="menu_add_funds"),
            ],
            [
                InlineKeyboardButton("📦 My Orders", callback_data="menu_orders"),
                InlineKeyboardButton("👤 My Profile", callback_data="menu_profile"),
            ],
            [
                InlineKeyboardButton("🎫 Support", callback_data="ticket_menu"),
                InlineKeyboardButton("🎁 Promo", callback_data="menu_referral"),
            ],
            [
                InlineKeyboardButton("❓ Help Center", callback_data="menu_help"),
            ],
        ]
        reply_markup = InlineKeyboardMarkup(keyboard)
        
        try:
            if update.callback_query:
                await update.callback_query.edit_message_text(welcome_text, reply_markup=reply_markup, parse_mode='Markdown')
            elif update.message:
                await update.message.reply_text(welcome_text, reply_markup=reply_markup, parse_mode='Markdown')
            else:
                # Fallback: send via context.bot
                chat_id = update.effective_chat.id if update.effective_chat else None
                if chat_id:
                    await context.bot.send_message(chat_id=chat_id, text=welcome_text, reply_markup=reply_markup, parse_mode='Markdown')
        except Exception as e:
            logger.error(f"Delivery error: {e}")
            if update.message:
                await update.message.reply_text("Welcome! Use the menu below to get started.")

    except Exception as e:
        logger.error(f"Error in start_command: {e}")
        try:
            await update.message.reply_text("An error occurred while setting up your profile. Please try again later.")
        except Exception:
            pass
