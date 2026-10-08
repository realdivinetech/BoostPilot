"""Registry of ConversationHandler instances so navigation can reset in-progress flows.

main.py registers every ConversationHandler here once the application is built.
Top-level screens (main menu, /start, browse lists, flow entry points) call
``cancel_active(update)`` to drop the current user's conversation state before
rendering. Without this, a half-finished wizard silently keeps receiving the
user's next text input - e.g. a ticket subject being parsed as an order link -
because ConversationHandler state lives in each handler's own store and no
single place can see it.
"""

from __future__ import annotations

import logging
from typing import List

from telegram import Update
from telegram.ext import ConversationHandler

logger = logging.getLogger(__name__)

_conversations: List[ConversationHandler] = []


def register(*handlers: ConversationHandler) -> None:
    """Register live ConversationHandler instances (call once from main)."""
    for handler in handlers:
        if handler not in _conversations:
            _conversations.append(handler)


def clear_registry() -> None:
    """Testing hook: forget all registered handlers."""
    _conversations.clear()


def cancel_active(update: Update) -> int:
    """Drop any in-progress conversation for the update's (chat, user).

    Returns the number of conversation states that were cleared.
    """
    user = update.effective_user
    if user is None:
        return 0

    cleared = 0
    for handler in _conversations:
        try:
            if handler.per_message:
                # None of the bot's conversations are message-scoped.
                continue
            key_parts = []
            if handler.per_chat:
                chat = update.effective_chat
                if chat is None:
                    continue
                key_parts.append(chat.id)
            if handler.per_user:
                key_parts.append(user.id)
            key = tuple(key_parts)
            # Private API, stable across PTB 20.x-22.x; the PTB version is
            # pinned exactly in requirements.txt.
            if key in handler._conversations:  # type: ignore[reportPrivateUsage]
                del handler._conversations[key]  # type: ignore[reportPrivateUsage]
                cleared += 1
        except Exception as exc:  # pragma: no cover - defensive
            logger.warning("cancel_active failed for %r: %s", handler, exc)

    if cleared:
        logger.info("Cleared %d conversation flow(s) for user %s", cleared, user.id)
    return cleared
