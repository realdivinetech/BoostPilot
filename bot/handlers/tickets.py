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
        "📝 **New Support Ticket**\n"
        "━━━━━━━━━━━━━━━━━━━━━━\n"
        "Please enter a **Subject** for your ticket.\n\n"
        "Examples:\n"
        "• _Order #123 not started_\n"
        "• _Payment issue_\n"
        "• _General inquiry_"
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
    user = update.effective_user
    
    # Check if this is a reply or a new ticket
    reply_ticket_id = context.user_data.get('reply_ticket_id')
    
    if reply_ticket_id:
        # It's a reply
        try:
            supabase.table("ticket_messages").insert({
                "ticket_id": reply_ticket_id,
                "sender": "user",
                "message": message
            }).execute()
            
            # Re-open if closed
            supabase.table("tickets").update({"status": "open"}).eq("id", reply_ticket_id).execute()
            
            context.user_data.pop('reply_ticket_id', None)
            
            keyboard = [
                [InlineKeyboardButton("🎫 View Ticket", callback_data=f"ticket_view_{reply_ticket_id}")],
                [InlineKeyboardButton("🔙 Back to List", callback_data="ticket_list")]
            ]
            reply_markup = InlineKeyboardMarkup(keyboard)
            
            await update.message.reply_text("✅ Reply sent successfully!", reply_markup=reply_markup)
            
            # Update current view if user is in one
            context.user_data['view_ticket_id'] = reply_ticket_id
            
            # Notify Admin
            if ADMIN_TELEGRAM_ID:
                try:
                    await context.bot.send_message(
                        chat_id=ADMIN_TELEGRAM_ID,
                        text=f"💬 **New Reply on Ticket #{str(reply_ticket_id)[:8]}**\nUser: @{user.username}\nMessage: {message}",
                        parse_mode='Markdown'
                    )
                except Exception: pass
                
        except Exception as e:
            logger.error(f"Error sending reply: {e}")
            await update.message.reply_text("❌ Failed to send reply.")
            
        return ConversationHandler.END

    # New Ticket Flow
    subject = context.user_data.get('ticket_subject', 'No Subject')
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
                f"━━━━━━━━━━━━━━━━━━━━━━\n\n"
                f"🆔 **Ticket ID:** `#{str(ticket_id)[:8]}`\n"
                f"💬 **Subject:** {subject}\n\n"
                f"We have received your request and our support team will respond within 2-4 hours. You'll receive a notification here when we reply.",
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
        tickets_res = supabase.table("tickets").select("*").eq("user_id", user_uuid).order("created_at", ascending=False).limit(5).execute()
        
        if not tickets_res.data:
            text = (
                "📂 **My Tickets**\n"
                "━━━━━━━━━━━━━━━━━━━━━━\n"
                "You haven't opened any support tickets yet."
            )
            keyboard = [
                [InlineKeyboardButton("➕ Open New Ticket", callback_data="ticket_create")],
                [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
            ]
        else:
            text = (
                "📂 **Your Support Tickets**\n"
                "━━━━━━━━━━━━━━━━━━━━━━\n"
                "Select a ticket to view messages or send a reply:"
            )
            keyboard = []
            for t in tickets_res.data:
                status_emoji = "🟢" if t['status'] == 'open' else "🔴" if t['status'] == 'closed' else "🟡"
                # Subject truncation for cleaner list
                display_subject = (t['subject'][:25] + '..') if len(t['subject']) > 25 else t['subject']
                label = f"{status_emoji} {display_subject} ({t['status'].upper()})"
                keyboard.append([InlineKeyboardButton(label, callback_data=f"ticket_view_{t['id']}")])
            
            keyboard.append([InlineKeyboardButton("➕ Open New Ticket", callback_data="ticket_create")])
            keyboard.append([InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")])
                
        reply_markup = InlineKeyboardMarkup(keyboard)
        
        if query:
            await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
        else:
            await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
            
    except Exception as e:
        logger.error(f"Error listing tickets: {e}")

async def ticket_view(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """View ticket details and messages."""
    query = update.callback_query
    if query:
        await query.answer()
    
    # Try to get ticket_id from context if not in callback_data (for coming back from reply)
    if query and query.data.startswith("ticket_view_"):
        ticket_id = query.data.split("_")[-1]
    else:
        ticket_id = context.user_data.get('view_ticket_id')
        
    if not ticket_id:
        if query: await query.edit_message_text("❌ Ticket ID missing.")
        return

    context.user_data['view_ticket_id'] = ticket_id
    
    # Fetch ticket and messages
    ticket_res = supabase.table("tickets").select("*, ticket_messages(*)").eq("id", ticket_id).single().execute()
    if not ticket_res.data:
        if query: await query.edit_message_text("❌ Ticket not found.")
        return
    
    t = ticket_res.data
    messages = sorted(t.get('ticket_messages', []), key=lambda x: x['created_at'])
    
    status_emoji = "🟢" if t['status'] == 'open' else "🔴" if t['status'] == 'closed' else "🟡"
    text = (
        f"🎫 **Ticket Detail**\n"
        f"━━━━━━━━━━━━━━━━━━━━━━\n"
        f"**Subject:** {t['subject']}\n"
        f"**Status:** {status_emoji} {t['status'].upper()}\n"
        f"**ID:** `{str(t['id'])[:8]}`\n\n"
        f"💬 **Conversation:**\n"
    )
    
    for m in messages:
        sender = "👤 **You**" if m['sender'] == 'user' else "👨‍💻 **Support**"
        # Format date nicely
        try:
            from datetime import datetime
            dt = datetime.fromisoformat(m['created_at'].replace('Z', '+00:00'))
            msg_date = dt.strftime('%b %d, %H:%M')
        except Exception:
            msg_date = m['created_at'].split('T')[0]

        text += f"{sender} • _{msg_date}_\n{m['message']}\n\n"
    
    text += "━━━━━━━━━━━━━━━━━━━━━━"
        
    keyboard = [
        [InlineKeyboardButton("💬 Reply", callback_data=f"ticket_reply_{t['id']}")],
        [InlineKeyboardButton("🔙 Back to List", callback_data="ticket_list")]
    ]
    
    # Allow closing if open
    if t['status'] != 'closed':
        keyboard.insert(1, [InlineKeyboardButton("🔒 Close Ticket", callback_data=f"ticket_close_{t['id']}")])
        
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    if query:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    else:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')

async def ticket_reply_entry(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Entry for replying to a ticket."""
    query = update.callback_query
    await query.answer()
    
    ticket_id = query.data.split("_")[-1]
    context.user_data['reply_ticket_id'] = ticket_id
    
    await query.edit_message_text(
        "💬 **Send Reply**\n\nPlease enter your message below:",
        reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🔙 Cancel", callback_data=f"ticket_view_{ticket_id}")]]),
        parse_mode='Markdown'
    )
    return MESSAGE # Reuse MESSAGE state from creation flow if appropriate or define REPLY

async def ticket_close(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Close a ticket."""
    query = update.callback_query
    await query.answer()
    
    ticket_id = query.data.split("_")[-1]
    supabase.table("tickets").update({"status": "closed"}).eq("id", ticket_id).execute()
    
    await query.answer("Ticket closed.")
    await ticket_view(update, context)
        
def get_ticket_handler():
    return ConversationHandler(
        entry_points=[
            CommandHandler("ticket", ticket_create_entry),
            CallbackQueryHandler(ticket_create_entry, pattern="^ticket_create$"),
            CallbackQueryHandler(ticket_reply_entry, pattern="^ticket_reply_"),
            CallbackQueryHandler(ticket_view, pattern="^ticket_view_"),
            CallbackQueryHandler(ticket_list, pattern="^ticket_list$"),
            CallbackQueryHandler(ticket_close, pattern="^ticket_close_")
        ],
        states={
            SUBJECT: [MessageHandler(filters.TEXT & ~filters.COMMAND, enter_subject)],
            MESSAGE: [MessageHandler(filters.TEXT & ~filters.COMMAND, enter_message)]
        },
        fallbacks=[
            CallbackQueryHandler(ticket_cancel, pattern="^ticket_cancel$"),
            CommandHandler("cancel", ticket_cancel)
        ],
        allow_reentry=True
    )
