from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes, ConversationHandler, CommandHandler, CallbackQueryHandler, MessageHandler, filters
from database import supabase
import logging

logger = logging.getLogger(__name__)

# States for Promo Conversation
PROMO_CODE = 0

async def promo_entry(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Entry point for promo conversation via callback."""
    query = update.callback_query
    await query.answer()
    
    keyboard = [[InlineKeyboardButton("🔙 Cancel", callback_data="promo_cancel")]]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    await query.edit_message_text(
        "🎁 **Redeem Promo Code**\n\n"
        "Please enter your promo code below:",
        reply_markup=reply_markup,
        parse_mode='Markdown'
    )
    return PROMO_CODE

async def promo_input(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Handle promo code input."""
    code = update.message.text.strip()
    user = update.effective_user
    
    # Process redemption
    result_text = await process_promo_redemption(user, code)
    
    keyboard = [[InlineKeyboardButton("🔙 Back to Profile", callback_data="menu_profile")]]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    await update.message.reply_text(result_text, reply_markup=reply_markup, parse_mode='Markdown')
    return ConversationHandler.END

async def promo_cancel(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Cancel promo flow."""
    query = update.callback_query
    await query.answer()
    
    # Return to profile
    from handlers.general import profile_command
    await profile_command(update, context)
    return ConversationHandler.END

async def process_promo_redemption(user, code):
    """
    Core logic for redeeming a promo code.
    Returns a formatted string with the result.
    """
    try:
        # 1. Fetch promo
        promo_res = supabase.table("promos").select("*").eq("code", code).single().execute()
        if not promo_res.data:
            return "❌ **Invalid promo code.**"
        
        promo = promo_res.data
        
        if not promo['active']:
            return "❌ **This promo code is no longer active.**"
            
        # 2. Check Global Max Uses
        if promo['max_uses']:
            usage_count = supabase.table("promo_usages").select("id", count="exact").eq("promo_code", code).execute()
            if usage_count.count >= promo['max_uses']:
                return "❌ **This promo code has reached its maximum usage limit.**"

        # 3. Check Per User Limit
        # Get user ID from telegram_id
        user_res = supabase.table("users").select("id").eq("telegram_id", user.id).single().execute()
        if not user_res.data:
            return "❌ **Please start the bot with /start first.**"
        
        user_db_id = user_res.data['id']
        
        user_usage = supabase.table("promo_usages").select("id", count="exact").eq("promo_code", code).eq("user_id", user_db_id).execute()
        limit = promo.get('per_user_limit', 1)
        if user_usage.count >= limit:
            return f"❌ **You have already used this promo code {user_usage.count} times** (Limit: {limit})."

        # 4. Apply Benefit
        if promo['discount_type'] == 'fixed':
            amount = promo['value']
            # Call increment_balance RPC
            supabase.rpc("increment_balance", {"p_user_id": user_db_id, "p_amount": amount}).execute()
            
            # Log usage
            supabase.table("promo_usages").insert({
                "promo_code": code,
                "user_id": user_db_id
            }).execute()
            
            # Log transaction
            supabase.table("transactions").insert({
                "user_id": user_db_id,
                "type": "reward",
                "amount": amount,
                "currency": "USD", # Assuming USD base
                "status": "success",
                "metadata": {"promo_code": code},
                "reference": f"PROMO-{code}"
            }).execute()
            
            return f"✅ **Success!** ${amount} has been added to your balance."
            
        elif promo['discount_type'] == 'percent':
             return "⚠️ **Percentage discount promos are not yet supported for direct redemption.**"
        
        return "❌ **Unknown promo type.**"

    except Exception as e:
        logger.error(f"Error in process_promo_redemption: {e}")
        return "❌ **An error occurred while processing your request.**"

async def promo_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    /promo <code> - Redeem a promo code
    """
    user = update.effective_user
    if not user: return

    if not context.args:
        await update.message.reply_text(
            "🎁 **Redeem Promo Code**\n\n"
            "Usage: `/promo <code_name>`\n"
            "Or go to Profile -> Redeem Promo",
            parse_mode='Markdown'
        )
        return

    code = context.args[0].strip()
    result_text = await process_promo_redemption(user, code)
    await update.message.reply_text(result_text, parse_mode='Markdown')

async def referral_dashboard(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Show referral stats and link (Callback or Command).
    """
    user = update.effective_user
    if not user: return

    try:
        user_res = supabase.table("users").select("*").eq("telegram_id", user.id).single().execute()
        if not user_res.data:
            await update.message.reply_text("User not found.")
            return
        
        u = user_res.data
        referral_code = u.get('referral_code', 'N/A')
        
        # Get referral count
        ref_count_res = supabase.table("users").select("id", count="exact").eq("referred_by", u['id']).execute()
        ref_count = ref_count_res.count
        
        # Determine bot username for link
        bot_username = context.bot.username
        ref_link = f"https://t.me/{bot_username}?start={referral_code}"
        
        text = (
            "🤝 **Referral Program**\n"
            "━━━━━━━━━━━━━━━━━━━━━━\n"
            "Share your link with friends and earn rewards for every deposit they make!\n\n"
            f"🔗 **Your Referral Link:**\n`{ref_link}`\n\n"
            f"📊 **Your Statistics:**\n"
            f"• 👥 **Total Referrals:** {ref_count}\n"
            f"• 💰 **Total Earnings:** $0.00\n\n"
            "✨ _Bonus: You get 5% of all their deposits!_"
        )
        
        keyboard = [
            [InlineKeyboardButton("🔙 Back to Profile", callback_data="menu_profile")]
        ]
        reply_markup = InlineKeyboardMarkup(keyboard)
        
        if update.callback_query:
            await update.callback_query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
        else:
            await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
            
    except Exception as e:
        logger.error(f"Error in referral_dashboard: {e}")
        if update.callback_query:
            await update.callback_query.message.reply_text("Error loading referral data.")
        else:
            await update.message.reply_text("Error loading referral data.")

async def referral_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Alias for referral dashboard command."""
    await referral_dashboard(update, context)

# Conversation Handler for Promo
promo_conv_handler = ConversationHandler(
    entry_points=[CallbackQueryHandler(promo_entry, pattern="^promo_redeem$")],
    states={
        PROMO_CODE: [
            MessageHandler(filters.TEXT & ~filters.COMMAND, promo_input)
        ],
    },
    fallbacks=[
        CallbackQueryHandler(promo_cancel, pattern="^promo_cancel$"),
        CommandHandler("cancel", promo_cancel)
    ],
    allow_reentry=True
)
