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
            "referral_code": str(telegram_id) # Ensure every user has a referral code
        }
        
        # Check if user exists to handle first-time welcome vs return
        existing_user_res = supabase.table("users").select("id, total_spent_usd, loyalty_tier, referred_by").eq("telegram_id", telegram_id).execute()
        is_new_user = not existing_user_res.data

        if is_new_user:
            data["currency"] = "USD"
            data["loyalty_tier"] = "bronze"
            if referrer_id:
                data["referred_by"] = referrer_id
            
            # Use insert for new users to ensure defaults are respected
            supabase.table("users").insert(data).execute()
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
            # For returning users, update tier based on spend
            user_rec = existing_user_res.data[0]
            total_spent = float(user_rec.get('total_spent_usd') or 0)
            
            if total_spent >= 500:
                new_tier = 'gold'
            elif total_spent >= 100:
                new_tier = 'silver'
            else:
                new_tier = 'bronze'
            
            if user_rec.get('loyalty_tier') != new_tier:
                data["loyalty_tier"] = new_tier

            # Allow setting referred_by for existing users if they don't have one yet
            if not user_rec.get('referred_by') and referrer_id and referrer_id != user_rec.get('id'):
                data["referred_by"] = referrer_id

            # Use update to preserve currency and other settings
            supabase.table("users").update(data).eq("telegram_id", telegram_id).execute()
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
