import logging
from datetime import datetime
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes, ConversationHandler, CallbackQueryHandler, MessageHandler, filters, CommandHandler
from database import supabase, safe_db_execute
from handlers.error_handler import handler_error_wrapper, safe_reply, answer_callback, is_admin_user, md
from handlers.registry import cancel_active
from config import ADMIN_TELEGRAM_ID, WEB_APP_URL

logger = logging.getLogger(__name__)

# Conversation States
SUBJECT, MESSAGE = range(2)


def _admin_ticket_url(ticket_id) -> str:
    """Deep link into the admin dashboard ticket page for notifications."""
    base = (WEB_APP_URL or "").split("/miniapp", 1)[0].rstrip("/")
    return f"{base}/admin/tickets/{ticket_id}"


async def _notify_admin(context: ContextTypes.DEFAULT_TYPE, body: str, ticket_id) -> None:
    """Send an admin notification with working dashboard + bot buttons."""
    if not ADMIN_TELEGRAM_ID:
        return
    try:
        keyboard = [
            [InlineKeyboardButton("🎫 Open in Dashboard", url=_admin_ticket_url(ticket_id))],
            [InlineKeyboardButton("👁 View in Bot", callback_data=f"ticket_view_{ticket_id}")],
        ]
        await context.bot.send_message(
            chat_id=ADMIN_TELEGRAM_ID,
            text=body,
            reply_markup=InlineKeyboardMarkup(keyboard),
            parse_mode='Markdown'
        )
    except Exception as e:
        logger.error(f"Failed to notify admin for ticket {ticket_id}: {e}")

@handler_error_wrapper
async def ticket_menu(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """
    Shows the main Ticket menu: Create Ticket | My Tickets
    """
    query = update.callback_query
    cancel_active(update)
    if query:
        await answer_callback(query)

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
    elif update.message:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')

@handler_error_wrapper
async def ticket_create_entry(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Entry point for ticket creation wizard."""
    query = update.callback_query
    cancel_active(update)
    if query:
        await answer_callback(query)

    # A stale reply target must not hijack this fresh creation flow.
    if context.user_data is not None:
        context.user_data.pop('reply_ticket_id', None)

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
    elif update.message:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
        
    return SUBJECT

@handler_error_wrapper
async def enter_subject(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not update.message or not update.message.text:
        return SUBJECT
        
    subject = update.message.text.strip()
    if len(subject) > 100:
        await update.message.reply_text("⚠️ Subject is too long. Please keep it under 100 characters.")
        return SUBJECT
        
    if context.user_data is None:
        pass
    
    user_data = context.user_data if context.user_data is not None else {}
    user_data['ticket_subject'] = subject
    
    keyboard = [[InlineKeyboardButton("🔙 Cancel", callback_data="ticket_cancel")]]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    await update.message.reply_text(
        "✅ Subject saved.\n\n"
        "Now, please describe your issue in **Detail** (max 2000 characters):",
        reply_markup=reply_markup,
        parse_mode='Markdown'
    )
    return MESSAGE

@handler_error_wrapper
async def enter_message(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not update.message or not update.message.text:
        return MESSAGE
        
    message = update.message.text.strip()
    if len(message) > 2000:
        await update.message.reply_text("⚠️ Message is too long. Please keep it under 2000 characters.")
        return MESSAGE
        
    user = update.effective_user
    if not user:
        await update.message.reply_text("❌ Unable to identify your account. Please try again.")
        return ConversationHandler.END

    user_handle = f"@{user.username}" if getattr(user, "username", None) else "unknown"
    
    user_data = context.user_data if context.user_data is not None else {}
        
    # Check if this is a reply or a new ticket
    reply_ticket_id = user_data.get('reply_ticket_id')
    
    if reply_ticket_id:
        # It's a reply. The flow is shared by users and the admin, so the
        # sender must be derived from who is actually typing.
        admin_sender = is_admin_user(user)
        sender = "support" if admin_sender else "user"
        try:
            safe_db_execute(supabase.table("ticket_messages").insert({
                "ticket_id": reply_ticket_id,
                "sender": sender,
                "message": message
            }))

            if not admin_sender:
                # Re-open if closed - only a customer reply re-opens the ticket.
                safe_db_execute(supabase.table("tickets").update({"status": "open"}).eq("id", reply_ticket_id))

            user_data.pop('reply_ticket_id', None)

            keyboard = [
                [InlineKeyboardButton("🎫 View Ticket", callback_data=f"ticket_view_{reply_ticket_id}")],
                [InlineKeyboardButton("🔙 Back to List", callback_data="ticket_list")]
            ]
            reply_markup = InlineKeyboardMarkup(keyboard)

            await update.message.reply_text("✅ Reply sent successfully!", reply_markup=reply_markup)

            # Update current view if user is in one
            user_data['view_ticket_id'] = reply_ticket_id

            # Notify Admin about customer replies only (never self-notify)
            if not admin_sender:
                try:
                    # Get user info for more detailed notification
                    user_info = ""
                    try:
                        user_res = safe_db_execute(supabase.table("users").select("email, username").eq("telegram_id", user.id).maybe_single())
                        if user_res and user_res.data:
                            user_row = user_res.data
                            user_info = f"\n👤 User: {md(user_row.get('username', 'N/A'))} ({md(user_row.get('email', 'N/A'))})"
                    except Exception as e:
                        logger.warning(f"Failed to fetch user info for notification: {e}")

                    await _notify_admin(
                        context,
                        f"💬 **New Reply on Ticket**\n\n"
                        f"🆔 Ticket ID: `{str(reply_ticket_id)[:8]}`\n"
                        f"{user_info}\n\n"
                        f"💬 Reply Message:\n{md(message)}",
                        reply_ticket_id
                    )
                except Exception as e:
                    logger.error(f"Failed to notify admin of ticket reply: {e}")

        except Exception as e:
            logger.error(f"Error sending reply: {e}")
            await update.message.reply_text("❌ Failed to send reply.")

        return ConversationHandler.END

    # New Ticket Flow
    subject = user_data.get('ticket_subject', 'No Subject')
    try:
        user_res = safe_db_execute(supabase.table("users").select("id").eq("telegram_id", user.id).maybe_single())
        if not user_res or not user_res.data:
            await update.message.reply_text("❌ Error: Profile not found. Please /start again.")
            return ConversationHandler.END
            
        user_uuid = user_res.data.get('id')
        if not user_uuid:
            await update.message.reply_text("❌ Error: User ID not found.")
            return ConversationHandler.END
            
        # Create Ticket
        ticket_res = safe_db_execute(supabase.table("tickets").insert({
            "user_id": user_uuid,
            "subject": subject,
            "status": "open",
            "priority": "normal"
        }))
        
        if ticket_res and ticket_res.data and isinstance(ticket_res.data, list) and len(ticket_res.data) > 0:
            ticket_id = ticket_res.data[0].get('id')
            if not ticket_id:
                await update.message.reply_text("❌ Failed to retrieve ticket ID.")
                return ConversationHandler.END
            # Create First Message
            safe_db_execute(supabase.table("ticket_messages").insert({
                "ticket_id": ticket_id,
                "sender": "user",
                "message": message
            }))
            
            keyboard = [
                [InlineKeyboardButton("📂 My Tickets", callback_data="ticket_list")],
                [InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")]
            ]
            reply_markup = InlineKeyboardMarkup(keyboard)
            
            await update.message.reply_text(
                f"✅ **Ticket Created Successfully!**\n"
                f"━━━━━━━━━━━━━━━━━━━━━━\n\n"
                f"🆔 **Ticket ID:** `#{str(ticket_id)[:8]}`\n"
                f"💬 **Subject:** {md(subject)}\n\n"
                f"We have received your request and our support team will respond within 2-4 hours. You'll receive a notification here when we reply.",
                reply_markup=reply_markup,
                parse_mode='Markdown'
            )
            
            # Notify Admin with detailed information
            if ADMIN_TELEGRAM_ID:
                try:
                    # Get user info for more detailed notification
                    user_info = ""
                    try:
                        user_res = safe_db_execute(supabase.table("users").select("email, username").eq("id", user_uuid).maybe_single())
                        if user_res and user_res.data:
                            user_row = user_res.data
                            user_info = f"\n👤 User: {md(user_row.get('username', 'N/A'))} ({md(user_row.get('email', 'N/A'))})"
                    except Exception as e:
                        logger.warning(f"Failed to fetch user info for notification: {e}")

                    await _notify_admin(
                        context,
                        f"🆕 **New Ticket Created**\n\n"
                        f"🎫 Subject: {md(subject)}\n"
                        f"🆔 Ticket ID: `{str(ticket_id)[:8]}`\n"
                        f"{user_info}\n\n"
                        f"💬 Message:\n{md(message)}",
                        ticket_id
                    )
                except Exception as e:
                    logger.warning(f"Failed to notify admin: {e}")
                    
        else:
            await update.message.reply_text("❌ Failed to create ticket. Please try again.")
            
    except Exception as e:
        logger.error(f"Error creating ticket: {e}")
        await update.message.reply_text("❌ An error occurred.")
        
    return ConversationHandler.END

@handler_error_wrapper
async def ticket_list(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Lists tickets for the user."""
    query = update.callback_query
    cancel_active(update)
    if query:
        await answer_callback(query)

    user = update.effective_user
    if not user:
        return ConversationHandler.END

    try:
        # Get User DB ID
        user_res = safe_db_execute(supabase.table("users").select("id").eq("telegram_id", user.id).maybe_single())
        user_db_id = (user_res.data or {}).get('id') if user_res and user_res.data else None
        
        if not user_db_id:
            msg = "Please /start first."
            if query: await query.edit_message_text(msg)
            elif update.message: await update.message.reply_text(msg)
            return ConversationHandler.END

        tickets_res = safe_db_execute(supabase.table("tickets") \
            .select("id, subject, status, created_at") \
            .eq("user_id", user_db_id) \
            .order("created_at", desc=True))
        
        if not tickets_res or not tickets_res.data:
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
            for t in (tickets_res.data or []):
                status_emoji = "🟢" if t.get('status') == 'open' else "🔴" if t.get('status') == 'closed' else "🟡"
                subject = str(t.get('subject', 'No Subject'))
                display_subject = subject
                label = f"{status_emoji} {display_subject} ({str(t.get('status', 'unknown')).upper()})"
                keyboard.append([InlineKeyboardButton(label, callback_data=f"ticket_view_{t.get('id')}")])
            
            keyboard.append([InlineKeyboardButton("➕ Open New Ticket", callback_data="ticket_create")])
            keyboard.append([InlineKeyboardButton("🔙 Back to Menu", callback_data="menu_start")])
                
        reply_markup = InlineKeyboardMarkup(keyboard)
        
        if query:
            await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
        elif update.message:
            await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
            
    except Exception as e:
        logger.error(f"Error listing tickets: {e}")
        await safe_reply(update, "❌ An error occurred while listing your tickets. Please try again later.")
    return ConversationHandler.END

@handler_error_wrapper
async def ticket_view(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """View ticket details and messages."""
    query = update.callback_query
    cancel_active(update)
    if query:
        await answer_callback(query)

    user_data = context.user_data if context.user_data is not None else {}

    # Try to get ticket_id from context if not in callback_data (for coming back from reply)
    ticket_id = None
    if query and query.data and query.data.startswith("ticket_view_"):
        ticket_id = query.data.split("_")[-1]
    else:
        ticket_id = user_data.get('view_ticket_id')
        
    if not ticket_id:
        msg = "❌ Ticket ID missing."
        if query: await query.edit_message_text(msg)
        elif update.message: await update.message.reply_text(msg)
        return ConversationHandler.END

    user_data['view_ticket_id'] = ticket_id
    
    # Fetch ticket and messages
    try:
        ticket_res = safe_db_execute(supabase.table("tickets").select("*, ticket_messages(*)").eq("id", ticket_id).maybe_single())
    except Exception as e:
        logger.error(f"Database error fetching ticket: {e}")
        msg = "❌ An error occurred while fetching the ticket."
        if query: await query.edit_message_text(msg)
        elif update.message: await update.message.reply_text(msg)
        return ConversationHandler.END

    if not ticket_res or not ticket_res.data:
        msg = "❌ Ticket not found."
        if query: await query.edit_message_text(msg)
        elif update.message: await update.message.reply_text(msg)
        return ConversationHandler.END

    ticket = ticket_res.data

    # Ownership: only the ticket owner (or the admin) may view it.
    viewer = update.effective_user
    if not viewer or not is_admin_user(viewer):
        owner_res = safe_db_execute(supabase.table("users").select("id").eq("telegram_id", viewer.id if viewer else 0).maybe_single())
        owner_id = owner_res.data.get('id') if owner_res and owner_res.data and isinstance(owner_res.data, dict) else None
        if not owner_id or str(ticket.get('user_id')) != str(owner_id):
            msg = "❌ Ticket not found."
            if query: await query.edit_message_text(msg)
            elif update.message: await update.message.reply_text(msg)
            return ConversationHandler.END

    messages = sorted(ticket.get('ticket_messages', []) or [], key=lambda x: x.get('created_at') or '')
    
    status_emoji = "🟢" if ticket.get('status') == 'open' else "🔴" if ticket.get('status') == 'closed' else "🟡"
    text = (
        f"🎫 **Ticket Detail**\n"
        f"━━━━━━━━━━━━━━━━━━━━━━\n"
        f"**Subject:** {md(ticket.get('subject', 'No Subject'))}\n"
        f"**Status:** {status_emoji} {md(str(ticket.get('status', 'unknown')).upper())}\n"
        f"**ID:** `{str(ticket.get('id'))[:8]}`\n\n"
        f"💬 **Conversation:**\n"
    )
    
    for m in messages:
        sender = "👤 **You**" if m.get('sender') == 'user' else "👨‍💻 **Support**"
        # Format date nicely
        try:
            # Handle ISO date parsing with split and replace for robustness
            raw_date = m.get('created_at', '')
            if raw_date:
                dt_str = str(raw_date).split('.')[0].replace('Z', '').replace(' ', 'T')
                dt = datetime.fromisoformat(dt_str)
                msg_date = dt.strftime('%b %d, %H:%M')
            else:
                msg_date = "Recent"
        except Exception as e:
            logger.error(f"Error parsing ticket message date: {e}")
            msg_date = "Recent"

        text += f"{sender} • _{msg_date}_\n{md(m.get('message', ''))}\n\n"
    
    text += "━━━━━━━━━━━━━━━━━━━━━━"
        
    keyboard = [
        [InlineKeyboardButton("💬 Reply", callback_data=f"ticket_reply_{ticket.get('id')}")],
        [InlineKeyboardButton("🔙 Back to List", callback_data="ticket_list")]
    ]
    
    # Allow closing if open
    if ticket.get('status') != 'closed':
        keyboard.insert(1, [InlineKeyboardButton("🔒 Close Ticket", callback_data=f"ticket_close_{ticket.get('id')}")])
        
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    if query:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    elif update.message:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    return ConversationHandler.END

@handler_error_wrapper
async def ticket_reply_entry(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Entry for replying to a ticket."""
    query = update.callback_query
    if not query:
        return ConversationHandler.END
    cancel_active(update)
    await answer_callback(query)

    if not query.data:
        return ConversationHandler.END

    ticket_id = query.data.split("_")[-1]

    # Ownership: only the ticket owner (or the admin) may reply.
    viewer = update.effective_user
    if not viewer or not is_admin_user(viewer):
        owner_res = safe_db_execute(supabase.table("users").select("id").eq("telegram_id", viewer.id if viewer else 0).maybe_single())
        owner_id = owner_res.data.get('id') if owner_res and owner_res.data and isinstance(owner_res.data, dict) else None
        ticket_res = safe_db_execute(supabase.table("tickets").select("user_id").eq("id", ticket_id).maybe_single())
        ticket = ticket_res.data if ticket_res and ticket_res.data else None
        if not owner_id or not ticket or str(ticket.get('user_id')) != str(owner_id):
            if query.message:
                await query.edit_message_text("❌ Ticket not found.")
            return ConversationHandler.END

    user_data = context.user_data if context.user_data is not None else {}
    user_data['reply_ticket_id'] = ticket_id

    await query.edit_message_text(
        "💬 **Send Reply**\n\nPlease enter your message below:",
        reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🔙 Cancel", callback_data=f"ticket_view_{ticket_id}")]]),
        parse_mode='Markdown'
    )
    return MESSAGE # Reuse MESSAGE state from creation flow if appropriate or define REPLY

@handler_error_wrapper
async def ticket_close(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Close a ticket."""
    query = update.callback_query
    if not query:
        return
    if not query.data:
        return

    ticket_id = query.data.split("_")[-1]

    # Ownership: only the ticket owner (or the admin) may close it.
    viewer = update.effective_user
    if not viewer or not is_admin_user(viewer):
        owner_res = safe_db_execute(supabase.table("users").select("id").eq("telegram_id", viewer.id if viewer else 0).maybe_single())
        owner_id = owner_res.data.get('id') if owner_res and owner_res.data and isinstance(owner_res.data, dict) else None
        ticket_res = safe_db_execute(supabase.table("tickets").select("user_id").eq("id", ticket_id).maybe_single())
        ticket = ticket_res.data if ticket_res and ticket_res.data else None
        if not owner_id or not ticket or str(ticket.get('user_id')) != str(owner_id):
            await answer_callback(query, "❌ Ticket not found.")
            return

    safe_db_execute(supabase.table("tickets").update({"status": "closed"}).eq("id", ticket_id))

    # Single answer here; ticket_view's answer is tolerated.
    await answer_callback(query, "Ticket closed.")
    await ticket_view(update, context)
    return ConversationHandler.END

@handler_error_wrapper
async def ticket_cancel(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Cancel ticket creation."""
    query = update.callback_query
    if query:
        await query.answer()
        await ticket_menu(update, context)
    elif update.message:
        await update.message.reply_text("❌ Ticket creation canceled.")
        await ticket_menu(update, context)
    return ConversationHandler.END
        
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
        allow_reentry=True,
        per_message=False
    )
