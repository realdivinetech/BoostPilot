from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock

import pytest
from telegram import CallbackQuery, Chat, Message, Update, User
from telegram.ext import ConversationHandler

from handlers.general import stale_menu_callback, unknown_text
from handlers.orders import order_conv_handler, search_conv_handler, CONFIRM_ORDER
from handlers.promo import promo_conv_handler
from handlers.tickets import get_ticket_handler
from handlers.wallet import wallet_conv_handler


def cb_update(data: str, *, user_id: int = 111, chat_id: int = 222) -> Update:
    user = User(id=user_id, first_name="Tester", is_bot=False)
    chat = Chat(id=chat_id, type="private")
    message = Message(message_id=1, date=datetime.now(timezone.utc), chat=chat, from_user=user)
    cq = CallbackQuery(id="cb1", from_user=user, chat_instance="ci", data=data, message=message)
    return Update(update_id=1, callback_query=cq)


def test_svc_search_matches_search_conv_not_order_conv():
    # Regression: order entry used to be ^svc_ and swallowed the search button,
    # so the user got "Service not found" instead of the search prompt.
    update = cb_update("svc_search")
    assert order_conv_handler.check_update(update) is None
    assert search_conv_handler.check_update(update) is not None


def test_svc_numeric_matches_order_conv():
    update = cb_update("svc_123")
    assert order_conv_handler.check_update(update) is not None
    assert search_conv_handler.check_update(update) is None


def test_active_order_conv_falls_through_for_menu_and_search():
    # Active flow + non-matching button must fall through so menu/catch-all
    # handlers get a chance (and cancel_active can abandon the flow).
    key = (222, 111)  # (chat_id, user_id)
    order_conv_handler._conversations[key] = CONFIRM_ORDER  # type: ignore[reportPrivateUsage]
    try:
        assert order_conv_handler.check_update(cb_update("menu_services")) is None
        assert order_conv_handler.check_update(cb_update("svc_search")) is None
        # The matching button still routes into the conversation.
        assert order_conv_handler.check_update(cb_update("confirm_order")) is not None
    finally:
        order_conv_handler._conversations.pop(key, None)  # type: ignore[reportPrivateUsage]


def test_all_conversations_use_per_message_false():
    # With per_message=False Telegram does not require an answer per callback,
    # which is what the answer-early pattern in the handlers relies on.
    handlers = [
        order_conv_handler,
        search_conv_handler,
        wallet_conv_handler,
        promo_conv_handler,
        get_ticket_handler(),
    ]
    for handler in handlers:
        assert isinstance(handler, ConversationHandler)
        assert handler.per_message is False


@pytest.mark.asyncio
async def test_stale_menu_callback_answers_expired_button():
    update = AsyncMock()
    update.callback_query = AsyncMock()
    context = MagicMock()

    await stale_menu_callback(update, context)

    update.callback_query.answer.assert_called_once()
    args, kwargs = update.callback_query.answer.call_args
    assert "expired" in args[0].lower()
    assert kwargs.get("show_alert") is False


@pytest.mark.asyncio
async def test_unknown_text_replies_in_private_chat():
    update = AsyncMock()
    update.message = AsyncMock()
    update.effective_chat = MagicMock(type="private")
    context = MagicMock()

    await unknown_text(update, context)

    update.message.reply_text.assert_called_once()


@pytest.mark.asyncio
async def test_unknown_text_ignored_outside_private_chats():
    update = AsyncMock()
    update.message = AsyncMock()
    update.effective_chat = MagicMock(type="group")
    context = MagicMock()

    await unknown_text(update, context)

    update.message.reply_text.assert_not_called()
