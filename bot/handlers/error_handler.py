"""
Error handling utilities for bot handlers
Ensures consistent error handling and logging across all handlers
"""

import logging
from typing import Optional, Callable, Any
from telegram import Update
from telegram.ext import ContextTypes, ConversationHandler
from database import supabase

logger = logging.getLogger(__name__)


class BotError(Exception):
    """Base exception for bot errors"""
    pass


class DatabaseError(BotError):
    """Database operation failed"""
    pass


async def safe_db_query(query_fn: Callable, *args, **kwargs) -> Optional[Any]:
    """
    Safely execute a database query with error handling.
    Returns result on success, None on error.
    """
    try:
        result = query_fn(*args, **kwargs)
        if hasattr(result, 'execute'):
            result = result.execute()
        return result
    except Exception as e:
        logger.error(f'Database query failed: {e}', exc_info=True)
        return None


async def safe_reply(update: Update, text: str, parse_mode: str = 'Markdown', **kwargs):
    """Safely send a reply, handling both messages and callback queries"""
    try:
        if update.callback_query:
            await update.callback_query.answer()
            await update.callback_query.edit_message_text(text, parse_mode=parse_mode, **kwargs)
        elif update.message:
            await update.message.reply_text(text, parse_mode=parse_mode, **kwargs)
    except Exception as e:
        logger.error(f'Failed to send reply: {e}', exc_info=True)


def get_user_id(update: Update) -> Optional[int]:
    """Safely get user ID from update"""
    try:
        return update.effective_user.id if update.effective_user else None
    except Exception as e:
        logger.error(f'Failed to get user ID: {e}')
        return None


async def get_db_user(telegram_id: int) -> Optional[dict]:
    """Fetch user from database with error handling"""
    try:
        response = supabase.table("users") \
            .select("*") \
            .eq("telegram_id", telegram_id) \
            .maybe_single() \
            .execute()
        
        if response and response.data:
            return response.data
        return None
    except Exception as e:
        logger.error(f'Failed to fetch user {telegram_id}: {e}')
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
    """
    async def wrapped(update: Update, context: ContextTypes.DEFAULT_TYPE):
        try:
            return await handler_fn(update, context)
        except Exception as e:
            logger.error(f'Handler {handler_fn.__name__} failed: {e}', exc_info=True)
            await safe_reply(update, 
                "⚠️ An error occurred. Please try again later.\n"
                "If the problem persists, contact support.",
                parse_mode='Markdown'
            )
            return ConversationHandler.END
    
    return wrapped

