from logging import getLogger
logger = getLogger(__name__)
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo
from telegram.ext import ContextTypes
from database import supabase, get_price, safe_float, safe_db_execute
from handlers.error_handler import handler_error_wrapper, safe_reply, answer_callback, md
from handlers.registry import cancel_active
from config import WEB_APP_URL
import time
from datetime import datetime

@handler_error_wrapper
async def profile_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    /profile command handler.
    """
    user = update.effective_user
    if not user:
        return

    cancel_active(update)
    query = update.callback_query
    await answer_callback(query)

    res = safe_db_execute(supabase.table("users").select("*").eq("telegram_id", user.id).maybe_single())
    if not res or not res.data:
        msg = "Profile not found. /start"
        if query:
            await query.edit_message_text(msg)
        elif update.message:
            await update.message.reply_text(msg)
        return
    
    user_data = res.data
    db_user_id = user_data.get('id')
    raw_balance = safe_float(user_data.get('balance'))
    user_currency = user_data.get('currency', 'USD')
    
    logger.info(f"Profile for {user.id}: balance={raw_balance}, currency={user_currency}, db_id={db_user_id}")
    
    # Get referral count directly from users table for 100% accuracy
    ref_count_res = safe_db_execute(supabase.table("users").select("id", count="exact").eq("referred_by", db_user_id)) # type: ignore
    referral_count = ref_count_res.count if ref_count_res else 0
    
    logger.info(f"Referrals for {db_user_id}: {referral_count}")
    
    # Get total referral earnings via single sum query
    earn_res = safe_db_execute(supabase.table("transactions")
        .select("amount")
        .eq("user_id", db_user_id)
        .eq("type", "reward")
        .eq("status", "success"))
    
    total_earned_usd = sum(safe_float(t.get('amount')) for t in (earn_res.data if earn_res and earn_res.data else []))
    
    # Get referral commission % from settings with proper fallback
    comm_pct = 5.0
    try:
        settings_res = safe_db_execute(supabase.table("settings").select("value").eq("key", "referral_config").maybe_single())
        if settings_res and settings_res.data:
            config = settings_res.data.get('value', {})
            # Try commission_pct first, then bonus_value, then fallback
            comm_pct = safe_float(config.get('commission_pct', config.get('bonus_value', 5.0)))
    except Exception as e:
        logger.error(f"Error fetching referral config: {e}")

    # Balance in database is in USD, convert to user_currency for display
    # We use include_spread=False for balance display to show actual value
    balance, display_currency = get_price(raw_balance, user_currency, include_spread=False)
    
    # Convert earnings for display (exclude spread)
    earnings, _ = get_price(total_earned_usd, user_currency, include_spread=False)
    
    logger.info(f"Converted: balance={balance} {display_currency}, earnings={earnings}")
    
    # Safe date parsing
    created_at_raw = user_data.get('created_at')
    try:
        if created_at_raw:
            # Use split to handle potential microsecond/timezone formatting issues
            dt_str = str(created_at_raw).split('.')[0].replace('Z', '').replace(' ', 'T')
            member_since = datetime.fromisoformat(dt_str).strftime('%b %d, %Y')
        else:
            member_since = datetime.now().strftime('%b %d, %Y')
    except Exception as e:
        logger.error(f"Error parsing date {created_at_raw}: {e}")
        member_since = "Recent"

    text = (
        f"👤 **Your Pilot Profile**\n"
        f"━━━━━━━━━━━━━━━━━━━━━━\n"
        f"**ID:** `{user_data.get('telegram_id', 'Unknown')}`\n"
        f"**Username:** @{md(user_data.get('username', 'Unknown'))}\n"
        f"**Balance:** {display_currency} {balance:,.2f}\n"
        f"**Loyalty Tier:** {md(str(user_data.get('loyalty_tier', 'BRONZE')).upper())}\n"
        f"**Member Since:** {member_since}\n\n"
        f"🤝 **Referral Stats**\n"
        f"• **Referrals:** {referral_count}\n"
        f"• **Total Earnings:** {display_currency} {earnings:,.2f}\n"
        f"• **Code:** `{user_data.get('referral_code', 'N/A')}`\n\n"
        f"💡 _Share your code to earn {comm_pct:.0f}% commission on every friend's purchase!_"
    )
    
    keyboard = [
        [InlineKeyboardButton("💱 Change Currency", callback_data="menu_currency")],
        [InlineKeyboardButton("🤝 Referral Program", callback_data="menu_referral")],
        [InlineKeyboardButton("🎁 Redeem Promo", callback_data="promo_redeem")],
        [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    if query:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    elif update.message:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')

@handler_error_wrapper
async def help_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    cancel_active(update)
    await answer_callback(update.callback_query)

    text = (
        "🚀 **BoostPilot Help Center**\n"
        "━━━━━━━━━━━━━━━━━━━━━━\n\n"
        "**🛍 How to Order:**\n"
        "1️⃣ Open the **Mini App** from the menu below.\n"
        "2️⃣ Browse through our extensive list of services.\n"
        "3️⃣ Select your target platform and service.\n"
        "4️⃣ Enter your link and quantity, then confirm!\n\n"
        "**💰 Adding Funds:**\n"
        "Tap **Add Funds** in the menu or within the Mini App. We support various automatic payment methods with instant delivery.\n\n"
        "**🎫 Support:**\n"
        "Face an issue? Our team is ready to help! Open a support ticket via the button below or in the Mini App's Account tab.\n\n"
        "💡 *Tip: The Mini App provides the most features and best experience!*"
    )
    
    bot_username = context.bot.username if context.bot else None
    app_url = WEB_APP_URL or (f"https://t.me/{bot_username}" if bot_username else "https://t.me/BoostPilotBot")
    keyboard = []

    # Use a normal URL button for fallback and preserve web app behavior when we have a valid mini-app URL.
    if WEB_APP_URL:
        keyboard.append([InlineKeyboardButton("📂 Open Mini App", web_app=WebAppInfo(url=app_url))])
    else:
        keyboard.append([InlineKeyboardButton("📂 Open Mini App", url=app_url)])

    keyboard.extend([
        [InlineKeyboardButton("🎫 Support Center", callback_data="ticket_menu")],
        [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
    ])
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    if update.callback_query:
        await update.callback_query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    elif update.message:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')

@handler_error_wrapper
async def menu_callback_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Routes menu_ callbacks.
    """
    query = update.callback_query
    if not query:
        return
    data = query.data
    if not data:
        return
    if not update.effective_user:
        return
    user_id = update.effective_user.id
    
    # Lightweight debounce: ignore identical callback repeated within 700ms
    user_data = context.user_data if context.user_data is not None else {}
    last_key = user_data.get("last_menu_key")
    last_time = user_data.get("last_menu_time", 0.0)
    key = data
    now = time.time()
    if last_key == key and (now - last_time) < 0.7:
        await query.answer("Please wait a moment...", show_alert=False)
        return
    
    if context.user_data is not None:
        context.user_data["last_menu_key"] = key
        context.user_data["last_menu_time"] = now

    # Opening any menu screen leaves half-finished flows behind on purpose.
    cancel_active(update)

    if data == "menu_start":
        from handlers.onboarding import start_command
        # start_command handles both message and callback now
        await start_command(update, context)
        
    elif data == "menu_add_funds":
        from handlers.wallet import add_funds_prompt
        await add_funds_prompt(update, context)
        
    elif data == "menu_services":
        from handlers.orders import services_list
        await services_list(update, context)
        
    elif data == "menu_orders":
        from handlers.orders import my_orders_command
        await my_orders_command(update, context)
    elif data == "menu_favorites":
        from handlers.orders import favorites_list
        await favorites_list(update, context)
        
    elif data == "menu_profile":
        await profile_command(update, context)
        
    elif data == "menu_wallet":
        from handlers.wallet import balance_command
        await balance_command(update, context)
        
    elif data == "menu_referral":
        from handlers.promo import referral_dashboard
        await referral_dashboard(update, context)
        
    elif data == "menu_help":
        await help_command(update, context)
    
    elif data == "ticket_menu":
        from handlers.tickets import ticket_menu
        await ticket_menu(update, context)
    
    elif data == "menu_currency":
        await currency_menu(update, context)
    else:
        # menu_* data no longer wired to a screen: give feedback, never a spinner.
        await answer_callback(query, "⌛ This menu is no longer available. Tap /start to refresh it.")

@handler_error_wrapper
async def currency_menu(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Shows currency selection menu.
    """
    query = update.callback_query
    if not query:
        return
    cancel_active(update)
    await answer_callback(query)
    
    currencies = [
        'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'NGN', 'KES', 'GHS', 'UGX', 'TZS', 
        'CHF', 'JPY', 'CNY', 'INR', 'MXN', 'BRL', 'SGD', 'HKD', 'ZAR', 'PKR', 
        'BDT', 'RUB', 'TRY', 'EGP', 'MYR', 'IDR'
    ]
    
    keyboard = []
    # Create 3 columns
    for i in range(0, len(currencies), 3):
        row = [InlineKeyboardButton(curr, callback_data=f"set_currency_{curr}") for curr in currencies[i:i+3]]
        keyboard.append(row)
    
    keyboard.append([InlineKeyboardButton("🔙 Back to Profile", callback_data="menu_profile")])
    
    text = "💱 **Select Your Preferred Currency**\n\nAll prices across the bot and mini-app will be shown in your chosen currency."
    
    if query.message:
        await query.edit_message_text(text, reply_markup=InlineKeyboardMarkup(keyboard), parse_mode='Markdown')

@handler_error_wrapper
async def set_currency_callback(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Updates user currency.
    """
    query = update.callback_query
    if not query or not query.data:
        return
    currency = query.data.replace("set_currency_", "")
    user = update.effective_user
    if not user:
        return
    user_id = user.id
    
    try:
        # Get internal UUID for the user
        user_res = safe_db_execute(supabase.table("users").select("id").eq("telegram_id", user_id).maybe_single())
        if user_res and user_res.data:
            user_db_id = user_res.data.get("id")
            if user_db_id:
                # Use RPC function to safely convert balance and update currency
                safe_db_execute(supabase.rpc("change_user_currency", {
                    "p_user_id": user_db_id,
                    "p_new_currency": currency
                }))
            else:
                # Fallback if user ID not found
                safe_db_execute(supabase.table("users").update({"currency": currency}).eq("telegram_id", user_id))
        else:
            # Fallback if user not found by ID (shouldn't happen)
            safe_db_execute(supabase.table("users").update({"currency": currency}).eq("telegram_id", user_id))
    except Exception as e:
        logger.error(f"Error updating currency for user {user_id}: {e}")
        # Fallback to direct update if RPC fails
        safe_db_execute(supabase.table("users").update({"currency": currency}).eq("telegram_id", user_id))
    
    await answer_callback(query, f"Currency updated to {currency}!")
    await profile_command(update, context)

@handler_error_wrapper
async def stale_menu_callback(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Catch-all for callback buttons no longer wired to any handler.

    Registered last in main.py so an expired button always gets feedback
    instead of a spinner that spins forever.
    """
    query = update.callback_query
    if not query:
        return
    await answer_callback(query, "⌛ This button has expired. Tap /start to open the main menu.")


@handler_error_wrapper
async def unknown_text(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Friendly reply to free text that falls outside every conversation flow."""
    message = update.message
    chat = update.effective_chat
    if not message or (chat and chat.type != "private"):
        return
    await message.reply_text(
        "🤔 I didn't quite catch that.\n\n"
        "Use the buttons below to get things done, or type /start to open the main menu.",
        reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🏠 Main Menu", callback_data="menu_start")]]),
    )

# Deprecated: show_main_menu and my_orders are now integrated into start_command and orders.py
