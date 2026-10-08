import pytest
from unittest.mock import MagicMock
from telegram.ext import ConversationHandler

from handlers.registry import register, clear_registry, cancel_active


def _make_handler() -> ConversationHandler:
    return ConversationHandler(
        entry_points=[],
        states={},
        fallbacks=[],
        per_chat=True,
        per_user=True,
        per_message=False,
    )


def _update(chat_id: int = 111, user_id: int = 222) -> MagicMock:
    update = MagicMock()
    update.effective_chat.id = chat_id
    update.effective_user.id = user_id
    return update


@pytest.fixture(autouse=True)
def _clean_registry():
    clear_registry()
    yield
    clear_registry()


def test_cancel_active_clears_matching_key():
    handler = _make_handler()
    handler._conversations[(111, 222)] = 3  # type: ignore[reportPrivateUsage]
    register(handler)

    cleared = cancel_active(_update())

    assert cleared == 1
    assert (111, 222) not in handler._conversations  # type: ignore[reportPrivateUsage]


def test_cancel_active_ignores_other_users():
    handler = _make_handler()
    handler._conversations[(111, 333)] = 3  # type: ignore[reportPrivateUsage]
    register(handler)

    cleared = cancel_active(_update(user_id=222))

    assert cleared == 0
    assert (111, 333) in handler._conversations  # type: ignore[reportPrivateUsage]


def test_cancel_active_without_user_is_noop():
    handler = _make_handler()
    handler._conversations[(111, 222)] = 3  # type: ignore[reportPrivateUsage]
    register(handler)

    update = MagicMock()
    update.effective_user = None

    assert cancel_active(update) == 0
    assert (111, 222) in handler._conversations  # type: ignore[reportPrivateUsage]


def test_cancel_active_without_registry_is_noop():
    # No registered conversations: nothing to clear, never raises.
    assert cancel_active(_update()) == 0
