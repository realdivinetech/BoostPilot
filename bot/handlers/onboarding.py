from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes
from database import supabase
import logging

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
    
    # Upsert user
    try:
        data = {
            "telegram_id": telegram_id,
            "username": username,
        }
        
        # Check if user exists
        existing_user = supabase.table("users").select("id, telegram_id").eq("telegram_id", telegram_id).execute()
        
        if not existing_user.data:
            # Check for referral
            referrer_id = None
            if context.args:
                ref_code = context.args[0]
                # Find user with this referral code
                try:
                    ref_res = supabase.table("users").select("id").eq("referral_code", ref_code).execute()
                    if ref_res.data:
                        referrer_id = ref_res.data[0]['id']
                except Exception as e:
                    logger.error(f"Error resolving referral code: {e}")

            if referrer_id:
                data["referred_by"] = referrer_id

            supabase.table("users").insert(data).execute()
            logger.info(f"New user created: {telegram_id} ({username})")
            
            welcome_text = (
                f"👋 **Welcome to BoostPilot, {first_name}!** 🚀\n\n"
                "I am your personal social media growth assistant.\n\n"
                "🔥 **What can I do?**\n"
                "• Boost Likes, Followers, Views\n"
                "• Instant Delivery\n"
                "• 24/7 Support\n\n"
                "👇 **Get Started by adding funds or browsing services:**"
            )
        else:
            logger.info(f"User returned: {telegram_id} ({username})")
            welcome_text = f"👋 **Welcome back, {first_name}!** 🚀\n\nReady to boost your presence today?"

        # Main Menu Keyboard
        keyboard = [
            [
                InlineKeyboardButton("💰 Add Funds", callback_data="menu_add_funds"),
                InlineKeyboardButton("🛍 Services", callback_data="menu_services"),
            ],
            [
                InlineKeyboardButton("📦 My Orders", callback_data="menu_orders"),
                InlineKeyboardButton("👤 Profile", callback_data="menu_profile"),
            ],
            [
                InlineKeyboardButton("🎫 Support", callback_data="ticket_menu"),
                InlineKeyboardButton("❓ Help", callback_data="menu_help"),
            ],
            [
                InlineKeyboardButton("🔎 Search", callback_data="svc_search"),
                InlineKeyboardButton("⭐ Favorites", callback_data="menu_favorites"),
            ]
        ]
        reply_markup = InlineKeyboardMarkup(keyboard)
        
        try:
            if update.callback_query:
                await update.callback_query.edit_message_text(welcome_text, reply_markup=reply_markup, parse_mode='Markdown')
            elif update.message:
                await update.message.reply_text(welcome_text, reply_markup=reply_markup, parse_mode='Markdown')
            else:
                # Fallback: send via context.bot
                await context.bot.send_message(chat_id=update.effective_chat.id, text=welcome_text, reply_markup=reply_markup, parse_mode='Markdown')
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
