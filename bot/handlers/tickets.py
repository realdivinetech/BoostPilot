import logging
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes, ConversationHandler, CallbackQueryHandler, MessageHandler, filters, CommandHandler
from database import supabase
from config import ADMIN_TELEGRAM_ID

logger = logging.getLogger(__name__)

# Conversation States
SUBJECT, MESSAGE = range(2)

async def ticket_menu(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Shows the main Ticket menu: Create Ticket | My Tickets
    """
    query = update.callback_query
    if query:
        await query.answer()
    
    text = (
        "🎫 **Support Tickets**\n\n"
        "Need help? You can open a new ticket or view your existing ones."
    )
    
    keyboard = [
        [InlineKeyboardButton("➕ Open New Ticket", callback_data="ticket_create")],
        [InlineKeyboardButton("📂 My Tickets", callback_data="ticket_list")],
        [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    if query:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    else:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')

async def ticket_create_entry(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Entry point for ticket creation wizard."""
    query = update.callback_query
    if query:
        await query.answer()
        
    keyboard = [[InlineKeyboardButton("🔙 Cancel", callback_data="ticket_cancel")]]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    text = (
        "📝 **New Support Ticket**\n\n"
        "Please enter a **Subject** for your ticket (e.g., 'Order not started'):"
    )
    
    if query:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    else:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
        
    return SUBJECT

async def enter_subject(update: Update, context: ContextTypes.DEFAULT_TYPE):
    subject = update.message.text
    context.user_data['ticket_subject'] = subject
    
    keyboard = [[InlineKeyboardButton("🔙 Cancel", callback_data="ticket_cancel")]]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    await update.message.reply_text(
        "✅ Subject saved.\n\n"
        "Now, please describe your issue in **Detail**:",
        reply_markup=reply_markup,
        parse_mode='Markdown'
    )
    return MESSAGE

async def enter_message(update: Update, context: ContextTypes.DEFAULT_TYPE):
    message = update.message.text
    subject = context.user_data.get('ticket_subject', 'No Subject')
    user = update.effective_user
    
    # Get User UUID
    try:
        user_res = supabase.table("users").select("id").eq("telegram_id", user.id).single().execute()
        if not user_res.data:
            await update.message.reply_text("❌ Error: Profile not found. Please /start again.")
            return ConversationHandler.END
            
        user_uuid = user_res.data['id']
        
        # Create Ticket
        ticket_res = supabase.table("tickets").insert({
            "user_id": user_uuid,
            "subject": subject,
            "status": "open",
            "priority": "normal"
        }).execute()
        
        if ticket_res.data:
            ticket_id = ticket_res.data[0]['id']
            # Create First Message
            supabase.table("ticket_messages").insert({
                "ticket_id": ticket_id,
                "sender": "user",
                "message": message
            }).execute()
            
            keyboard = [
                [InlineKeyboardButton("📂 My Tickets", callback_data="ticket_list")],
                [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
            ]
            reply_markup = InlineKeyboardMarkup(keyboard)
            
            await update.message.reply_text(
                f"✅ **Ticket Created Successfully!**\n"
                f"Ticket ID: `#{str(ticket_id)[:8]}`\n\n"
                f"We have received your request and will respond shortly.",
                reply_markup=reply_markup,
                parse_mode='Markdown'
            )
            
            # Notify Admin
            if ADMIN_TELEGRAM_ID:
                try:
                    await context.bot.send_message(
                        chat_id=ADMIN_TELEGRAM_ID,
                        text=f"🆕 **New Ticket**\nUser: @{user.username}\nSubject: {subject}\nMessage: {message}",
                        parse_mode='Markdown'
                    )
                except Exception as e:
                    logger.warning(f"Failed to notify admin: {e}")
                    
        else:
            await update.message.reply_text("❌ Failed to create ticket. Please try again.")
            
    except Exception as e:
        logger.error(f"Error creating ticket: {e}")
        await update.message.reply_text("❌ An error occurred.")
        
    return ConversationHandler.END

async def ticket_cancel(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Cancel ticket creation."""
    query = update.callback_query
    if query:
        await query.answer()
        await ticket_menu(update, context)
    else:
        await update.message.reply_text("❌ Ticket creation canceled.")
        # If canceled by command, maybe show menu
    return ConversationHandler.END

async def ticket_list(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Show list of user's tickets."""
    query = update.callback_query
    if query:
        await query.answer()
        
    user = update.effective_user
    
    try:
        user_res = supabase.table("users").select("id").eq("telegram_id", user.id).single().execute()
        if not user_res.data:
            return
        
        user_uuid = user_res.data['id']
        
        # Fetch tickets
        tickets_res = supabase.table("tickets").select("*").eq("user_id", user_uuid).order("created_at", desc=True).limit(5).execute()
        
        if not tickets_res.data:
            text = "📂 **My Tickets**\n\nYou have no support tickets."
        else:
            text = "📂 **My Tickets (Last 5)**\n\n"
            for t in tickets_res.data:
                status_emoji = "🟢" if t['status'] == 'open' else "🔴" if t['status'] == 'closed' else "🟡"
                text += f"`#{str(t['id'])[:8]}` - {status_emoji} {t['status'].upper()}\n{t['subject']}\n\n"
                
        keyboard = [
            [InlineKeyboardButton("➕ Open New Ticket", callback_data="ticket_create")],
            [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
        ]
        reply_markup = InlineKeyboardMarkup(keyboard)
        
        if query:
            await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
        else:
            await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
            
    except Exception as e:
        logger.error(f"Error listing tickets: {e}")
        
def get_ticket_handler():
    return ConversationHandler(
        entry_points=[
            CommandHandler("ticket", ticket_create_entry),
            CallbackQueryHandler(ticket_create_entry, pattern="^ticket_create$")
        ],
        states={
            SUBJECT: [MessageHandler(filters.TEXT & ~filters.COMMAND, enter_subject)],
            MESSAGE: [MessageHandler(filters.TEXT & ~filters.COMMAND, enter_message)]
        },
        fallbacks=[
            CallbackQueryHandler(ticket_cancel, pattern="^ticket_cancel$"),
            CommandHandler("cancel", ticket_cancel)
        ],
        allow_reentry=True,
        per_message=True
    )
