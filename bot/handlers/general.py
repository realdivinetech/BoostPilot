from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes
from database import supabase

async def profile_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    /profile command handler.
    """
    user_id = update.effective_user.id
    
    res = supabase.table("users").select("*").eq("telegram_id", user_id).execute()
    if not res.data:
        await update.message.reply_text("Profile not found. /start")
        return
    
    user = res.data[0]
    
    text = (
        f"👤 **Your Profile**\n"
        f"------------------------------\n"
        f"**ID:** `{user['telegram_id']}`\n"
        f"**Username:** @{user['username']}\n"
        f"**Balance:** {user['currency']} {user['balance']}\n"
        f"**Tier:** {user['loyalty_tier'].upper()}\n"
        f"**Referral Code:** `{user['referral_code']}`\n\n"
        f"_Share your referral code to earn bonuses!_"
    )
    
    keyboard = [
        # [InlineKeyboardButton("📧 Change Email", callback_data="profile_email")], # Not implemented yet
        [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    if update.callback_query:
        await update.callback_query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    else:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')

async def help_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    text = (
        "❓ **Help Center**\n\n"
        "**🛍 How to Order:**\n"
        "1. Click **Services**\n"
        "2. Choose a category & service\n"
        "3. Enter the link & quantity\n\n"
        "**💰 Add Funds:**\n"
        "Click **Add Funds** and choose an amount. Payments are automatic.\n\n"
        "**🎫 Support:**\n"
        "If you face any issues, please open a ticket."
    )
    
    keyboard = [
        [InlineKeyboardButton("🎫 Open Ticket", callback_data="ticket_create")],
        [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    if update.callback_query:
        await update.callback_query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    else:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')

async def menu_callback_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Routes menu_ callbacks.
    """
    query = update.callback_query
    data = query.data
    user_id = update.effective_user.id
    now_ts = update.effective_message.date.timestamp() if update.effective_message and update.effective_message.date else None
    # Simple cooldown: 1.5 seconds between menu actions
    last_ts = context.user_data.get("last_menu_ts")
    if now_ts and last_ts and (now_ts - last_ts) < 1.5:
        await query.answer("Please wait a moment before the next action.", show_alert=False)
        return
    context.user_data["last_menu_ts"] = now_ts
    
    if data == "menu_start":
        from handlers.onboarding import start_command
        # start_command handles both message and callback now
        await start_command(update, context)
        
    elif data == "menu_add_funds":
        from handlers.wallet import balance_command
        await balance_command(update, context)
        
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
        
    elif data == "menu_referral":
        from handlers.promo import referral_dashboard
        await referral_dashboard(update, context)
        
    elif data == "menu_help":
        await help_command(update, context)

# Deprecated: show_main_menu and my_orders are now integrated into start_command and orders.py
