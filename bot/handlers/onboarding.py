from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo
from telegram.ext import ContextTypes
from database import supabase, safe_db_execute
from handlers.error_handler import handler_error_wrapper, safe_reply, answer_callback, md
from handlers.registry import cancel_active
import logging
from datetime import datetime, timezone
from config import WEB_APP_URL

logger = logging.getLogger(__name__)

@handler_error_wrapper
async def start_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    /start command handler.
    Upserts the user into the database and shows the main menu.
    """
    user = update.effective_user
    
    if not user:
        return

    # /start is the documented escape hatch: it must abandon any half-finished
    # wizard so the next message isn't swallowed by a stale flow.
    cancel_active(update)
    await answer_callback(update.callback_query)

    telegram_id = user.id
    username = user.username or ""
    first_name = user.first_name or ""
    last_name = user.last_name or ""
    
    # Upsert user
    try:
        # Check for deep link or referral in args
        start_param = None
        if context.args is not None and len(context.args) > 0:
            start_param = context.args[0]

        # One-time website link codes: /start link_<code> never runs the
        # referral/upsert flow - the claim RPC owns all row changes.
        if start_param and start_param.startswith("link_"):
            from handlers.linking import handle_link_start
            await handle_link_start(update, context, start_param[len("link_"):])
            return

        # One-time website sign-in codes: /start login_<code>.
        if start_param and start_param.startswith("login_"):
            from handlers.linking import handle_login_start
            await handle_login_start(update, context, start_param[len("login_"):])
            return
            
        referrer_id = None
        
        if start_param:
            # Check if it's a referral code (usually just a string or number, not starting with svc_, ticket_, etc.)
            is_deep_link = any(start_param.startswith(prefix) for prefix in ['svc_', 'ticket_', 'history', 'refills', 'account', 'favorites', 'services'])
            
            if not is_deep_link:
                try:
                    ref_res = safe_db_execute(supabase.table("users").select("id").eq("referral_code", start_param).maybe_single())
                    if ref_res and ref_res.data:
                        ref_user = ref_res.data
                        if isinstance(ref_user, dict):
                            referrer_id = ref_user.get('id')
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
        existing_user_res = safe_db_execute(supabase.table("users").select("id, total_spent_usd, loyalty_tier, referred_by").eq("telegram_id", telegram_id).maybe_single())
        is_new_user = not (existing_user_res and existing_user_res.data)

        if is_new_user:
            data["currency"] = "USD"
            data["loyalty_tier"] = "bronze"
            if referrer_id:
                data["referred_by"] = referrer_id
            
            # Use insert for new users to ensure defaults are respected
            safe_db_execute(supabase.table("users").insert(data))
            logger.info(f"New user created: {telegram_id} ({username})")
        else:
            # For returning users, update tier based on spend
            user_rec = existing_user_res.data if existing_user_res and existing_user_res.data else {}
            total_spent = float(user_rec.get('total_spent_usd') or 0)
            
            # TIER_THRESHOLDS should ideally be in config.py, but for now let's keep them here 
            # and ensure they match the DB logic.
            # Bronze: < 250, Silver: 250-999, Gold: 1000+
            if total_spent >= 1000:
                new_tier = 'gold'
            elif total_spent >= 250:
                new_tier = 'silver'
            else:
                new_tier = 'bronze'
            
            if user_rec.get('loyalty_tier') != new_tier:
                data["loyalty_tier"] = new_tier

            # Allow setting referred_by for existing users if they don't have one yet
            if not user_rec.get('referred_by') and referrer_id and referrer_id != user_rec.get('id'):
                data["referred_by"] = referrer_id

            # Use update to preserve currency and other settings
            safe_db_execute(supabase.table("users").update(data).eq("telegram_id", telegram_id))
            logger.info(f"User returned: {telegram_id} ({username})")

        welcome_text = (
            f"👋 **Welcome{' back' if not is_new_user else ''}, {md(first_name)}!** 🚀\n"
            f"━━━━━━━━━━━━━━━━━━━━━━\n"
            f"I am your personal **Social Media Growth Assistant**. I'll help you boost your online presence instantly and safely!\n\n"
            f"{'🔥 **Why Choose BoostPilot?**' if is_new_user else ''}\n"
            f"{'• ⚡ **Instant Delivery** on most services' if is_new_user else ''}\n"
            f"{'• 💎 **Premium Quality** high-retention users' if is_new_user else ''}\n"
            f"{'• 💰 **Best Prices** in the market' if is_new_user else ''}\n"
            f"{'• 🛠 **24/7 Support** via our ticket system' if is_new_user else ''}\n"
            f"{'👇 **Select an option below to get started:**' if is_new_user else '👇 **Select an option below to get started:**'}"
        )

        keyboard = [
            [InlineKeyboardButton("📂 Open Mini App", web_app=WebAppInfo(url=f"{WEB_APP_URL}"))],
            [
                InlineKeyboardButton("👤 Profile", callback_data="menu_profile"),
                InlineKeyboardButton("💳 Wallet", callback_data="menu_wallet")
            ],
            [
                InlineKeyboardButton("➕ Add Funds", callback_data="menu_add_funds"),
                InlineKeyboardButton("🛍 Services", callback_data="menu_services")
            ],
            [
                InlineKeyboardButton("📦 Orders", callback_data="menu_orders"),
                InlineKeyboardButton("⭐ Favorites", callback_data="menu_favorites")
            ],
            [InlineKeyboardButton("🎫 Support", callback_data="ticket_menu")],
            [InlineKeyboardButton("🎁 Promo", callback_data="promo_redeem")],
            [InlineKeyboardButton("❓ Help", callback_data="menu_help")]
        ]
        reply_markup = InlineKeyboardMarkup(keyboard)

        if update.callback_query:
            await update.callback_query.edit_message_text(welcome_text, reply_markup=reply_markup, parse_mode='Markdown')
        elif update.message:
            await update.message.reply_text(welcome_text, reply_markup=reply_markup, parse_mode='Markdown')

    except Exception as e:
        logger.error(f"Error in start_command: {e}")
        # The callback (if any) was already answered above; safe_reply
        # tolerates the second answer while still editing the message.
        await safe_reply(update, "❌ An error occurred. Please try again later.")