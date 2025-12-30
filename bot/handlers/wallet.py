import logging
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes, ConversationHandler, CommandHandler, CallbackQueryHandler, MessageHandler, filters
from database import supabase
from config import HELEKET_API_KEY
import uuid

logger = logging.getLogger(__name__)

# Stages for custom amount conversation
ENTER_AMOUNT = 1

async def balance_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    /balance command handler.
    Shows current balance and last 3 transactions.
    """
    user_id = update.effective_user.id
    
    # Fetch User Balance
    response = supabase.table("users").select("balance, currency, id").eq("telegram_id", user_id).execute()
    if not response.data:
        await update.message.reply_text("Please start the bot first with /start")
        return
        
    user = response.data[0]
    db_user_id = user.get('id')
    balance = float(user.get('balance', 0))
    currency = user.get('currency', 'NGN')
    
    # Fetch Last 3 Transactions
    tx_res = supabase.table("transactions") \
        .select("type, amount, status, created_at") \
        .eq("user_id", db_user_id) \
        .order("created_at", desc=True) \
        .limit(3) \
        .execute()
        
    tx_text = "\n".join([
        f"{'🟢' if tx['type'] == 'add_fund' else '🔴'} {tx['type']}: {tx['amount']} ({tx['status']})" for tx in tx_res.data
    ]) if tx_res.data else "No recent transactions."

    text = (
        f"💰 **Wallet Balance**\n"
        f"------------------------------\n"
        f"Current Balance: **{currency} {balance}**\n\n"
        f"📜 **Recent Transactions:**\n"
        f"{tx_text}"
    )
    
    keyboard = [
        [InlineKeyboardButton("➕ Add Funds", callback_data="wallet_add_funds")],
        [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    if update.callback_query:
        await update.callback_query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    else:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')

async def add_funds_prompt(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Shows options to add funds.
    """
    query = update.callback_query
    if query:
        await query.answer()
    
    keyboard = [
        [InlineKeyboardButton("₦1,000", callback_data="pay_1000"), InlineKeyboardButton("₦5,000", callback_data="pay_5000")],
        [InlineKeyboardButton("₦10,000", callback_data="pay_10000"), InlineKeyboardButton("✏️ Custom Amount", callback_data="pay_custom")],
        [InlineKeyboardButton("🔙 Back", callback_data="menu_start")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    text = "💳 **Select an amount to deposit:**"
    
    if query:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    else:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')

async def prompt_custom_amount(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Asks user to enter a custom amount.
    """
    query = update.callback_query
    await query.answer()
    
    await query.edit_message_text(
        "✏️ Please enter the amount you want to deposit (e.g., 2500):",
        reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("❌ Cancel", callback_data="cancel_payment")]])
    )
    return ENTER_AMOUNT

async def handle_custom_amount(update: Update, context: ContextTypes.DEFAULT_TYPE):
    text = update.message.text
    if not text.isdigit():
        await update.message.reply_text("Please enter a valid number (e.g., 5000).")
        return ENTER_AMOUNT
        
    amount = int(text)
    if amount < 1000:
        await update.message.reply_text("Minimum deposit is ₦1000. Please try again.")
        return ENTER_AMOUNT
        
    # Generate Link
    return await generate_payment_link_logic(update, context, amount)

async def create_payment_link(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Generates a payment link from button click.
    """
    query = update.callback_query
    await query.answer()
    
    data = query.data
    if data == "pay_custom":
        # Should be handled by ConversationHandler entry point, but if we are here via callback only...
        # We need to return the stage if we are inside a conversation.
        # But `create_payment_link` is usually a standard handler.
        # We'll split this: `pay_custom` goes to `prompt_custom_amount`.
        return await prompt_custom_amount(update, context)
        
    amount = int(data.split("_")[1])
    return await generate_payment_link_logic(update, context, amount)

async def generate_payment_link_logic(update: Update, context: ContextTypes.DEFAULT_TYPE, amount: int):
    # Determine if we are replying to message or editing query
    message = update.message if update.message else update.callback_query.message
    user = update.effective_user
    
    ref = str(uuid.uuid4())
    # In production, this URL would be the Heleket checkout page or your own intermediate page
    payment_link = f"https://heleket.com/pay/{ref}?amount={amount}" 
    
    text = (
        f"💳 **Deposit Initiated**\n\n"
        f"Amount: **₦{amount:,}**\n"
        f"Reference: `{ref}`\n\n"
        f"[👉 Click here to pay]({payment_link})\n\n"
        f"_Your balance will be updated automatically after payment._"
    )
    
    # Save Transaction
    user_res = supabase.table("users").select("id").eq("telegram_id", user.id).single().execute()
    if user_res.data:
        supabase.table("transactions").insert({
            "user_id": user_res.data['id'],
            "type": "add_fund",
            "amount": amount,
            "currency": "NGN",
            "reference": ref,
            "status": "pending"
        }).execute()
    
    keyboard = [[InlineKeyboardButton("🔙 Back to Wallet", callback_data="wallet_add_funds")]]
    reply_markup = InlineKeyboardMarkup(keyboard)

    if update.callback_query:
        await update.callback_query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    else:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    
    return ConversationHandler.END

async def cancel_payment(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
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
    per_message=True
)
