from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes, ConversationHandler, CommandHandler, CallbackQueryHandler, MessageHandler, filters
from database import supabase, safe_db_execute, safe_float, quantize_money, is_valid_money
from postgrest.types import CountMethod
from handlers.error_handler import handler_error_wrapper, safe_reply
import logging

logger = logging.getLogger(__name__)

# States for Promo Conversation
PROMO_CODE = 0

@handler_error_wrapper
async def promo_entry(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Entry point for promo conversation via callback."""
    query = update.callback_query
    if query:
        await query.answer()
    
    keyboard = [[InlineKeyboardButton("🔙 Cancel", callback_data="promo_cancel")]]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    if query:
        await query.edit_message_text(
            "🎁 **Redeem Promo Code**\n\n"
            "Please enter your promo code below:",
            reply_markup=reply_markup,
            parse_mode='Markdown'
        )
    return PROMO_CODE

@handler_error_wrapper
async def promo_input(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Handle promo code input."""
    if not update.message or not update.message.text:
        return PROMO_CODE
        
    code = update.message.text.strip()
    user = update.effective_user
    if not user:
        return ConversationHandler.END
    
    # Process redemption
    result_text = await process_promo_redemption(user, code)
    
    keyboard = [[InlineKeyboardButton("🔙 Back to Profile", callback_data="menu_profile")]]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    await update.message.reply_text(result_text, reply_markup=reply_markup, parse_mode='Markdown')
    return ConversationHandler.END

@handler_error_wrapper
async def promo_cancel(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Cancel promo flow."""
    query = update.callback_query
    if query:
        await query.answer()
    
    # Return to profile
    from handlers.general import profile_command
    await profile_command(update, context)
    return ConversationHandler.END

async def process_promo_redemption(user, code: str):
    """
    Core logic for redeeming a promo code.
    Returns a formatted string with the result.
    """
    if not user:
        return "❌ **User context missing.**"

    try:
        # 1. Fetch promo
        promo_res = safe_db_execute(supabase.table("promos").select("*").eq("code", code).maybe_single())
        if not promo_res or not promo_res.data:
            return "❌ **Invalid promo code.**"
        
        promo = promo_res.data
        
        if not promo.get('is_active'):
            return "❌ **This promo code is no longer active.**"
            
        # Check Expiry
        from datetime import datetime, timezone
        expires_at = promo.get('expires_at')
        if expires_at:
            # Parse ISO format string from Supabase
            try:
                # Remove 'Z' or '+00:00' if present for parsing, then treat as UTC
                expiry_dt = datetime.fromisoformat(expires_at.replace('Z', '+00:00'))
                if datetime.now(timezone.utc) > expiry_dt:
                    return "❌ **This promo code has expired.**"
            except Exception as e:
                logger.error(f"Error parsing promo expiry: {e}")

        # 2. Check Global Max Uses
        if promo.get('max_uses'):
            usage_count_res = safe_db_execute(supabase.table("promo_usages").select("id", count=CountMethod.exact).eq("promo_id", promo['id']))
            count = getattr(usage_count_res, 'count', 0)
            if count is not None and count >= promo['max_uses']:
                return "❌ **This promo code has reached its maximum usage limit.**"

        # 3. Check Per User Limit
        # Get user ID from telegram_id
        user_res = safe_db_execute(supabase.table("users").select("id").eq("telegram_id", user.id).maybe_single())
        if not user_res or not user_res.data:
            return "❌ **Please start the bot with /start first.**"
        
        user_db_id = user_res.data['id']
        
        user_usage_res = safe_db_execute(supabase.table("promo_usages").select("id", count=CountMethod.exact).eq("promo_id", promo['id']).eq("user_id", user_db_id))
        user_count = getattr(user_usage_res, 'count', 0)
        limit = promo.get('per_user_limit', 1)
        if user_count is not None and user_count >= limit:
            return f"❌ **You have already used this promo code {user_count} times** (Limit: {limit})."

        # 4. Apply Benefit
        if promo['type'] == 'fixed':
            # The credit amount comes from the admin-edited promo row; guard it
            # so a zero, negative, or non-finite discount_value can never reach
            # increment_balance (which would debit the user instead of crediting).
            amount = safe_float(promo.get('discount_value'))
            if not is_valid_money(amount, minimum=0):
                return "❌ **This promo has an invalid reward value. Contact support.**"
            amount = quantize_money(amount, places=2)
            # Call increment_balance RPC
            safe_db_execute(supabase.rpc("increment_balance", {"p_user_id": user_db_id, "p_amount_usd": amount}))
            
            # Log usage
            safe_db_execute(supabase.table("promo_usages").insert({
                "promo_code": code,
                "user_id": user_db_id
            }))
            
            # Log transaction
            safe_db_execute(supabase.table("transactions").insert({
                "user_id": user_db_id,
                "type": "reward",
                "amount": amount,
                "currency": "USD",
                "status": "success",
                "metadata": {"promo_code": code},
                "reference": f"PROMO-{code}"
            }))
            
            return f"✅ **Success!** `${amount:,.2f}` has been added to your balance."
            
        elif promo['type'] == 'percent':
             return "⚠️ **Percentage discount promos are not yet supported for direct redemption.**"
        
        return "❌ **Unknown promo type.**"

    except Exception as e:
        logger.error(f"Error in process_promo_redemption: {e}")
        return "❌ **An error occurred while processing your request.**"

@handler_error_wrapper
async def promo_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    /promo <code> - Redeem a promo code
    """
    user = update.effective_user
    if not user: return

    if not context.args:
        if update.message:
            await update.message.reply_text(
                "🎁 **Redeem Promo Code**\n\n"
                "Usage: `/promo <code_name>`\n"
                "Or go to Profile -> Redeem Promo",
                parse_mode='Markdown'
            )
        return

    code = context.args[0].strip()
    result_text = await process_promo_redemption(user, code)
    if update.message:
        await update.message.reply_text(result_text, parse_mode='Markdown')

@handler_error_wrapper
async def referral_dashboard(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Show referral stats, link, and leaderboard.
    """
    user = update.effective_user
    if not user: return

    try:
        user_res = safe_db_execute(supabase.table("users").select("*").eq("telegram_id", user.id).maybe_single())
        if not user_res or not user_res.data:
            if update.message:
                await update.message.reply_text("User not found.")
            return
        
        u = user_res.data
        referral_code = u.get('referral_code', 'N/A')
        
        # Get user referral stats
        ref_stats_res = safe_db_execute(supabase.table("user_referral_stats").select("*").eq("user_id", u['id']).maybe_single())
        ref_stats = ref_stats_res.data if ref_stats_res else {}
        if ref_stats is None: ref_stats = {}
        
        # Get total referral earnings
        earn_res = safe_db_execute(supabase.table("transactions").select("amount").eq("user_id", u['id']).eq("type", "reward").eq("status", "success"))
        earn_data = earn_res.data if earn_res and earn_res.data else []
        total_earned_usd = sum(safe_float(t.get('amount')) for t in earn_data)

        # Get referral commission % from settings
        comm_pct = 5.0
        try:
            settings_res = safe_db_execute(supabase.table("settings").select("value").eq("key", "referral_config").maybe_single())
            if settings_res and settings_res.data:
                config = settings_res.data.get('value', {})
                comm_pct = float(config.get('commission_pct') or config.get('bonus_value') or 5.0)
        except Exception:
            pass
        
        # Get leaderboard
        try:
            leaderboard_res = safe_db_execute(supabase.rpc("get_referral_leaderboard", {"limit_count": 5}))
            leaderboard = leaderboard_res.data or []
        except Exception as e:
            logger.error(f"Error fetching referral leaderboard: {e}")
            leaderboard = []
        
        # Determine bot username for link
        bot_username = context.bot.username
        ref_link = f"https://t.me/{bot_username}?start={referral_code}"
        
        if leaderboard:
            leaderboard_text = "\n🏆 **Top Referrers**\n"
            for i, entry in enumerate(leaderboard, 1):
                name = entry.get('username') or entry.get('first_name') or 'Pilot'
                if name.startswith('@'): name = name[1:]
                leaderboard_text += f"{i}. {name} — {entry['referral_count']} referrals\n"
        else:
            leaderboard_text = "\n🏆 **Top Referrers**\n_No referrals recorded yet. Be the first!_\n"
        
        text = (
            "🤝 **Referral Program**\n"
            "━━━━━━━━━━━━━━━━━━━━━━\n"
            "Share your link with friends and earn rewards for every purchase they make!\n\n"
            f"🔗 **Your Referral Link:**\n`{ref_link}`\n\n"
            f"📊 **Your Statistics:**\n"
            f"• 👥 **Total Referrals:** {ref_stats.get('referral_count', 0)}\n"
            f"• 💰 **Total Earnings:** ${total_earned_usd:.2f}\n"
            f"• 🎖️ **Rank:** _Coming soon_\n\n"
            f"{leaderboard_text}\n"
            f"✨ _Bonus: You get {comm_pct:.0f}% of all their purchases!_"
        )
        
        keyboard = [
            [InlineKeyboardButton("🔙 Back to Profile", callback_data="menu_profile")]
        ]
        reply_markup = InlineKeyboardMarkup(keyboard)
        
        if update.callback_query:
            await update.callback_query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
        elif update.message:
            await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
            
    except Exception as e:
        logger.error(f"Error in referral_dashboard: {e}")
        error_msg = "Error loading referral data."
        if update.callback_query:
            await update.callback_query.answer(error_msg, show_alert=True)
        elif update.message:
            await update.message.reply_text(error_msg)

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
    allow_reentry=True,
    per_message=False
)
