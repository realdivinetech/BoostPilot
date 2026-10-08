"""
Error handling utilities for bot handlers
Ensures consistent error handling and logging across all handlers
"""

import functools
import logging
import traceback
from typing import Optional, Callable, Any
from telegram import Update
from telegram.ext import ContextTypes, ConversationHandler
from telegram.helpers import escape_markdown
from config import ADMIN_TELEGRAM_ID
from database import supabase, safe_db_execute

logger = logging.getLogger(__name__)


class BotError(Exception):
    """Base exception for bot errors"""
    pass


class DatabaseError(BotError):
    """Database operation failed"""
    pass


async def answer_callback(query, text: Optional[str] = None, *, show_alert: bool = False) -> None:
    """Answer a callback query, tolerating an already-answered/expired query.

    Several screens are reached from handlers that already answered the same
    query (ticket_close -> ticket_view, promo_cancel -> profile, ...). Telegram
    rejects the second answer with BadRequest, which previously surfaced as a
    bogus error message instead of the intended screen.
    """
    if not query:
        return
    try:
        if text:
            await query.answer(text, show_alert=show_alert)
        else:
            await query.answer()
    except Exception:
        logger.debug("callback query already answered or expired", exc_info=True)


def md(value: Any) -> str:
    """Escape dynamic text for messages sent with parse_mode='Markdown'.

    User/DB strings routinely contain '_' or '*' (e.g. transaction type
    'add_fund', ticket subjects, usernames), which legacy Markdown reads as
    unclosed entities and Telegram rejects with BadRequest "Can't parse
    entities". Wrap every dynamic interpolation before sending.
    """
    try:
        return escape_markdown(str(value), 1)
    except Exception:
        return str(value)


def is_admin_user(user) -> bool:
    """True when the Telegram user is the configured bot admin."""
    if not user or not ADMIN_TELEGRAM_ID:
        return False
    return str(user.id) == str(ADMIN_TELEGRAM_ID)


async def safe_db_query(query_fn: Callable, *args, **kwargs) -> Optional[Any]:
    """
    Safely execute a database query with error handling.
    Returns result on success, None on error.
    """
    try:
        result = query_fn(*args, **kwargs)
        if hasattr(result, 'execute'):
            result = safe_db_execute(result)
        return result
    except Exception as e:
        logger.error(f'Database query failed: {e}\n{traceback.format_exc()}')
        return None


async def safe_reply(update: Update, text: str, parse_mode: str = 'Markdown', **kwargs):
    """Safely send a reply, handling both messages and callback queries"""
    try:
        if update.callback_query:
            try:
                await update.callback_query.answer()
            except Exception:
                pass
            await update.callback_query.edit_message_text(text, parse_mode=parse_mode, **kwargs)
        elif update.message:
            await update.message.reply_text(text, parse_mode=parse_mode, **kwargs)
    except Exception as e:
        logger.error(f'Failed to send reply: {e}\n{traceback.format_exc()}')


def get_user_id(update: Update) -> Optional[int]:
    """Safely get user ID from update"""
    try:
        if update.effective_user:
            return update.effective_user.id
        if update.callback_query and update.callback_query.from_user:
            return update.callback_query.from_user.id
        return None
    except Exception as e:
        logger.error(f'Failed to get user ID: {e}')
        return None


async def get_db_user(telegram_id: int) -> Optional[dict]:
    """Fetch user from database with error handling"""
    try:
        response = safe_db_execute(supabase.table("users") \
            .select("*") \
            .eq("telegram_id", telegram_id) \
            .maybe_single())
        
        if response and hasattr(response, 'data') and response.data:
            return response.data
        return None
    except Exception as e:
        logger.error(f'Failed to fetch user {telegram_id}: {e}\n{traceback.format_exc()}')
        return None


async def require_user_registered(update: Update, context: ContextTypes.DEFAULT_TYPE) -> Optional[dict]:
    """
    Middleware to check if user is registered.
    Returns user data on success, None on failure.
    """
    user_id = get_user_id(update)
    if not user_id:
        await safe_reply(update, "⚠️ Could not identify user. Please try again.")
        return None
    
    user_data = await get_db_user(user_id)
    if not user_data:
        await safe_reply(update, "❌ Please start the bot with /start to register.")
        return None
    
    return user_data


def handler_error_wrapper(handler_fn: Callable) -> Callable:
    """
    Decorator to wrap handlers with consistent error handling.
    Catches exceptions and returns appropriate conversation state.

    Accepts and forwards any positional/keyword arguments so the wrapper can
    decorate handlers with extra parameters (e.g. a trailing amount).
    """

    @functools.wraps(handler_fn)
    async def wrapped(*args, **kwargs):
        update = args[0] if args else kwargs.get('update')
        try:
            return await handler_fn(*args, **kwargs)
        except Exception as e:
            user_id = "Unknown"
            try:
                if update and update.effective_user:
                    user_id = update.effective_user.id
                elif update and update.callback_query:
                    user_id = update.callback_query.from_user.id
            except Exception:
                pass
                
            handler_name = handler_fn.__name__
            error_trace = traceback.format_exc()
            logger.error(f'Handler {handler_name} failed for user {user_id}: {e}\n{error_trace}')
            
            # If it's a callback query, we should at least answer it so the loading spinner stops
            if update and update.callback_query:
                try:
                    await update.callback_query.answer()
                except Exception:
                    pass

            try:
                if update:
                    await safe_reply(update, 
                        "❌ An error occurred. Please try again later.\n"
                        "If the problem persists, contact support.",
                        parse_mode='Markdown'
                    )
            except Exception as reply_err:
                logger.error(f"Failed to send error reply: {reply_err}")

            return ConversationHandler.END
    
    return wrapped

