import logging
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes, ConversationHandler, CommandHandler, CallbackQueryHandler, MessageHandler, filters
from database import supabase, get_price, safe_float, safe_db_execute, convert_currency, quantize_money, is_valid_money
from config import HELEKET_API_KEY, HELEKET_SHOP_ID, HELEKET_MERCHANT_ID, WEBHOOK_URL
from gateways.heleket import HeleketGateway
from handlers.error_handler import handler_error_wrapper, safe_reply, answer_callback, md
from handlers.registry import cancel_active
import uuid

logger = logging.getLogger(__name__)

# Initialize Gateway - Prioritize Merchant ID if available (it's the valid UUID in env)
heleket = HeleketGateway(HELEKET_API_KEY or "", HELEKET_MERCHANT_ID or HELEKET_SHOP_ID or "")

# Stages for custom amount conversation
ENTER_AMOUNT = 1

@handler_error_wrapper
async def balance_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    /balance command handler.
    Shows current balance and last 5 transactions.
    """
    user = update.effective_user
    if not user:
        return

    cancel_active(update)
    query = update.callback_query
    await answer_callback(query)

    # Fetch User Balance
    response = safe_db_execute(supabase.table("users").select("balance, currency, id, loyalty_tier").eq("telegram_id", user.id).maybe_single())
    if not response or not response.data:
        msg = "Please start the bot first with /start"
        if query:
            await query.edit_message_text(msg)
        elif update.message:
            await update.message.reply_text(msg)
        return
        
    user_data = response.data
    db_user_id = user_data.get('id')
    raw_balance = safe_float(user_data.get('balance'))
    user_currency = user_data.get('currency', 'USD')
    
    # Balance in database is USD canonical. Convert to user_currency for display.
    if user_currency != 'USD':
        balance, _ = get_price(raw_balance, user_currency, include_spread=False)
    else:
        balance = raw_balance
    currency = user_currency
    
    # Fetch Last 5 Transactions
    tx_res = safe_db_execute(supabase.table("transactions") \
        .select("type, amount, status, created_at, currency") \
        .eq("user_id", db_user_id) \
        .order("created_at", desc=True) \
        .limit(5))
        
    tx_lines = []
    tx_data = tx_res.data if tx_res and tx_res.data else []
    for tx in tx_data:
        tx_amount = safe_float(tx.get('amount'))
        tx_currency = tx.get('currency', 'USD')
        
        # If transaction currency matches user currency, use as is
        # Otherwise convert from transaction currency to user currency
        if tx_currency == user_currency:
            tx_val = tx_amount
            tx_curr = tx_currency
        else:
            # Transaction amount is usually in USD or the currency it was made in
            # For simplicity and consistency with the MiniApp, let's ensure we display in user_currency
            # If it's not in user_currency, we convert it
            from database import convert_to_usd
            usd_val = convert_to_usd(tx_amount, tx_currency, include_spread=False)
            tx_val, tx_curr = get_price(usd_val, user_currency, include_spread=False)
            
        tx_type = tx.get('type', 'unknown')
        # Mirror the Mini App (AccountTab): credits are green, debits red.
        # add_fund/refund/reward are money-in; order_charge is money-out.
        is_credit = (
            tx_amount > 0
            or tx_type in ('add_fund', 'refund', 'reward')
            or (tx_type == 'adjustment' and (tx.get('metadata') or {}).get('adjustment_type') == 'credit')
        )
        emoji = '🟢' if is_credit else '🔴'
        tx_lines.append(f"{emoji} {md(tx_type)}: {tx_curr} {tx_val:,.2f} ({md(tx.get('status', 'pending'))})")

    tx_text = "\n".join(tx_lines) if tx_lines else "No recent transactions."

    text = (
        f"💰 **Wallet Balance**\n"
        f"━━━━━━━━━━━━━━━━━━━━━━\n"
        f"Current Balance: **{currency} {balance:,.2f}**\n"
        f"Loyalty Tier: **{md(str(user_data.get('loyalty_tier') or 'basic').upper())}**\n\n"
        f"📜 **Recent Transactions:**\n"
        f"{tx_text}\n\n"
        f"💡 _Add funds to keep your growth active!_"
    )
    
    keyboard = [
        [InlineKeyboardButton("➕ Add Funds", callback_data="wallet_add_funds")],
        [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    if query:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    elif update.message:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')

@handler_error_wrapper
async def add_funds_prompt(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Shows options to add funds.
    """
    query = update.callback_query
    if query:
        await answer_callback(query)
    cancel_active(update)

    user = update.effective_user
    if not user:
        return
        
    user_res = safe_db_execute(supabase.table("users").select("currency").eq("telegram_id", user.id).maybe_single())
    user_currency = user_res.data.get('currency', 'USD') if (user_res and user_res.data) else 'USD'
    
    # Base USD amounts
    amounts_usd = [10, 25, 50, 100, 250, 500]
    converted = [get_price(amt, user_currency) for amt in amounts_usd]
    
    keyboard = []
    # Create rows of 2
    for i in range(0, len(converted), 2):
        row = []
        for j, (amt_val, curr_code) in enumerate(converted[i:i+2]):
            # Get the index in the original amounts_usd list
            idx = i + j
            if idx < len(amounts_usd):
                usd_val = amounts_usd[idx]
                # Use format_price logic: if amount is whole, show no decimals for buttons
                amt_str = f"{amt_val:,.0f}" if amt_val == int(amt_val) else f"{amt_val:,.2f}"
                row.append(InlineKeyboardButton(f"{curr_code} {amt_str}", callback_data=f"pay_{usd_val}"))
        keyboard.append(row)
        
    keyboard.append([InlineKeyboardButton("✏️ Custom USD", callback_data="pay_custom")])
    keyboard.append([InlineKeyboardButton("🔙 Back", callback_data="menu_start")])
    
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    text = (
        f"💳 **Select an amount to deposit:**\n\n"
        f"Prices are based in USD and converted to your currency: **{user_currency}**"
    )
    
    if query:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    elif update.message:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')

@handler_error_wrapper
async def prompt_custom_amount(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Asks user to enter a custom amount in USD.
    """
    query = update.callback_query
    if not query:
        return ConversationHandler.END
    cancel_active(update)
    await answer_callback(query)

    await query.edit_message_text(
        "✏️ Please enter the amount in **USD** you want to deposit (e.g., 20):",
        reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("❌ Cancel", callback_data="cancel_payment")]]),
        parse_mode='Markdown'
    )
    return ENTER_AMOUNT

@handler_error_wrapper
async def handle_custom_amount(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not update.message or not update.message.text:
        return ENTER_AMOUNT

    text = update.message.text
    try:
        amount_usd = float(text)
    except ValueError:
        await update.message.reply_text("Please enter a valid number (e.g., 25.50).")
        return ENTER_AMOUNT

    if not is_valid_money(amount_usd, minimum=0):
        await update.message.reply_text("Please enter an amount greater than zero.")
        return ENTER_AMOUNT

    # The gateway bills in 2-decimal minor units and the webhook validates
    # against the stored amount, so round the custom input to the same
    # precision before the invoice is created and the reference is stored.
    amount_usd = quantize_money(amount_usd, places=2)

    # Generate Link (Limits will be checked inside generate_payment_link_logic)
    return await generate_payment_link_logic(update, context, amount_usd)

@handler_error_wrapper
async def create_payment_link(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Generates a payment link from button click.
    """
    query = update.callback_query
    if not query:
        return ConversationHandler.END

    data = query.data
    # Handled here (not via prompt_custom_amount's own answer) so the query
    # is never answered twice when the wallet conversation is already active.
    if data == "pay_custom":
        return await prompt_custom_amount(update, context)

    await answer_callback(query)

    if not data:
        return ConversationHandler.END

    try:
        amount_usd = float(data.split("_")[1])
    except (ValueError, IndexError):
        return ConversationHandler.END

    return await generate_payment_link_logic(update, context, amount_usd)

@handler_error_wrapper
async def generate_payment_link_logic(update: Update, context: ContextTypes.DEFAULT_TYPE, amount_usd: float):
    # Determine if we are replying to message or editing query
    query = update.callback_query
    user = update.effective_user
    if not user:
        return ConversationHandler.END

    # One boundary where the amount must reflect what the gateway will charge
    # and what the webhook will later validate against.
    if not is_valid_money(amount_usd, minimum=0):
        text = "❌ **Amount must be greater than zero.**"
        if query:
            await query.edit_message_text(text)
        elif update.message:
            await update.message.reply_text(text)
        return ConversationHandler.END
    amount_usd = quantize_money(amount_usd, places=2)
    
    # Check if gateway is enabled and get limits
    settings_res = safe_db_execute(supabase.table("settings").select("value").eq("key", "gateways").maybe_single())
    gateways_config = settings_res.data.get('value', {}) if (settings_res and settings_res.data and isinstance(settings_res.data, dict)) else {}
    
    # We are using Heleket for now
    gateway_name = 'heleket'
    config = gateways_config.get(gateway_name, {})
    
    if not config.get('enabled', True):
        text = "❌ Payment gateway is currently disabled. Please try again later."
        if query:
            await query.edit_message_text(text, parse_mode='Markdown')
        elif update.message:
            await update.message.reply_text(text, parse_mode='Markdown')
        return ConversationHandler.END

    # Check Gateway Limits
    min_limit = config.get('min_deposit')
    max_limit = config.get('max_deposit')
    limit_currency = config.get('limit_currency', 'USD')
    
    # Convert input amount_usd to limit_currency for comparison
    amount_in_limit_currency = convert_currency(amount_usd, 'USD', limit_currency)
    
    # Check minimum limit
    if min_limit is not None and amount_in_limit_currency < min_limit:
        text = (
            f"❌ **Amount too low.**\n\n"
            f"Minimum deposit for this gateway is **{limit_currency} {min_limit:,.2f}**.\n"
            f"Your amount: **{limit_currency} {amount_in_limit_currency:,.2f}** (approx. USD {amount_usd:.2f})"
        )
        if query: await query.edit_message_text(text, parse_mode='Markdown')
        elif update.message: await update.message.reply_text(text, parse_mode='Markdown')
        return ConversationHandler.END

    # Check maximum limit
    if max_limit is not None and max_limit > 0 and amount_in_limit_currency > max_limit:
        text = (
            f"❌ **Amount too high.**\n\n"
            f"Maximum deposit for this gateway is **{limit_currency} {max_limit:,.2f}**.\n"
            f"Your amount: **{limit_currency} {amount_in_limit_currency:,.2f}** (approx. USD {amount_usd:.2f})"
        )
        if query: await query.edit_message_text(text, parse_mode='Markdown')
        elif update.message: await update.message.reply_text(text, parse_mode='Markdown')
        return ConversationHandler.END

    # Get user currency
    user_res = safe_db_execute(supabase.table("users").select("currency, id").eq("telegram_id", user.id).maybe_single())
    if not user_res or not user_res.data:
        text = "Please start the bot first."
        if query: await query.edit_message_text(text)
        elif update.message: await update.message.reply_text(text)
        return ConversationHandler.END

    user_currency = user_res.data.get('currency', 'USD')
    db_user_id = user_res.data.get('id')
    
    # Convert for payment display (though Heleket uses USD, we show user's currency too)
    amount_converted, currency = get_price(amount_usd, user_currency)
    
    # Validate conversion succeeded
    if not currency or currency != user_currency:
        logger.error(f"Currency conversion failed for user {user.id} to {user_currency}")
        text = "❌ Currency conversion failed. Please try again or contact support."
        if query: await query.edit_message_text(text)
        elif update.message: await update.message.reply_text(text)
        return ConversationHandler.END
    
    # Heleket uses USD for funding as per requirements
    order_id = str(uuid.uuid4())
    
    # Create Heleket Invoice
    callback_url = f"{WEBHOOK_URL}/webhook_heleket" if WEBHOOK_URL else None
    
    invoice = await heleket.create_invoice(
        amount=amount_usd,
        currency="USD",
        order_id=order_id,
        description=f"Add funds to BoostPilot wallet - User {user.id}",
        user_id=user.id,
        url_callback=callback_url
    )
    
    if invoice.get("status") == "error" or "error" in invoice:
        error_msg = invoice.get("message") or invoice.get("error") or "Unknown error"
        logger.error(f"Heleket error: {error_msg}")
        msg = f"❌ Failed to generate payment link: {error_msg}"
        if query:
            await query.edit_message_text(msg)
        elif update.message:
            await update.message.reply_text(msg)
        return ConversationHandler.END
        
    # RECORD PENDING TRANSACTION
    # This is critical so the webhook can find it later
    try:
        safe_db_execute(supabase.table("transactions").insert({
            "user_id": db_user_id,
            "type": "add_fund",
            "amount": amount_usd,
            "currency": "USD",
            "status": "pending",
            "reference": order_id,
            "metadata": {
                "gateway": "heleket",
                "invoice_id": invoice.get("id"),
                "user_currency": user_currency,
                "amount_user_currency": amount_converted
            }
        }))
    except Exception as e:
        logger.error(f"Failed to record pending transaction: {e}")
        text = "❌ Failed to initialize deposit in our database. Please try again or contact support."
        if query:
            await query.edit_message_text(text, parse_mode='Markdown')
        elif update.message:
            await update.message.reply_text(text, parse_mode='Markdown')
        return ConversationHandler.END

    url = str(invoice.get("url", ""))
    text = (
        f"✅ **Payment Link Generated!**\n\n"
        f"Amount: **USD {amount_usd:.2f}** ({user_currency} {amount_converted:,.2f})\n"
        f"Order ID: `{order_id}`\n\n"
        f"Please click the button below to complete your payment. "
        f"The link is valid for 1 hour."
    )
    
    keyboard = [
        [InlineKeyboardButton("💳 Pay Now", url=url)] if url else [],
        [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
    ]
    reply_markup = InlineKeyboardMarkup([k for k in keyboard if k])

    if query:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    elif update.message:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    
    return ConversationHandler.END

@handler_error_wrapper
async def cancel_payment(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if query:
        await query.answer()
        await query.edit_message_text("❌ Deposit cancelled.")
    return ConversationHandler.END

# Conversation Handler for Custom Amount
wallet_conv_handler = ConversationHandler(
    entry_points=[CallbackQueryHandler(prompt_custom_amount, pattern="^pay_custom$")],
    states={
        ENTER_AMOUNT: [MessageHandler(filters.TEXT & ~filters.COMMAND, handle_custom_amount)]
    },
    fallbacks=[
        CommandHandler("cancel", cancel_payment),
        CallbackQueryHandler(cancel_payment, pattern="^cancel_payment$")
    ],
    allow_reentry=True,
    per_message=False
)
