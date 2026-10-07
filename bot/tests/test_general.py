import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from handlers.general import profile_command, help_command, currency_menu, set_currency_callback
from tests.fake_supabase import FakeSupabase, optional, counted

PROFILE_ROW = {
    'id': 'user-uuid',
    'telegram_id': 12345678,
    'username': 'testuser',
    'balance': 100.0,
    'currency': 'USD',
    'loyalty_tier': 'bronze',
    'referral_code': 'REF123',
}


def _users_handler(query):
    if query.count_mode is not None:
        return None, 0
    return [PROFILE_ROW]


@pytest.mark.asyncio
async def test_profile_command():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.effective_user.username = "testuser"
    update.message.reply_text = AsyncMock()
    update.callback_query = None

    context = MagicMock()
    fake = FakeSupabase({
        'users': _users_handler,
        'transactions': lambda q: [{'amount': 0.0}],
        'settings': optional({'value': {'commission_pct': 5.0}}),
    })

    with patch('handlers.general.supabase', fake):
        await profile_command(update, context)

    assert update.message.reply_text.called
    args, kwargs = update.message.reply_text.call_args
    assert "Your Pilot Profile" in args[0]
    assert "@testuser" in args[0]
    assert "USD 100.00" in args[0]
    assert "REF123" in args[0]
    assert fake.was_called("users")


@pytest.mark.asyncio
async def test_help_command():
    update = AsyncMock()
    update.message.reply_text = AsyncMock()
    update.callback_query = None
    context = MagicMock()

    await help_command(update, context)

    assert update.message.reply_text.called
    args, kwargs = update.message.reply_text.call_args
    assert "Help Center" in args[0]


@pytest.mark.asyncio
async def test_currency_menu():
    update = AsyncMock()
    update.callback_query = AsyncMock()
    context = MagicMock()

    await currency_menu(update, context)

    assert update.callback_query.edit_message_text.called
    args, kwargs = update.callback_query.edit_message_text.call_args
    assert "Select Your Preferred Currency" in args[0]


@pytest.mark.asyncio
async def test_set_currency_callback():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.callback_query = AsyncMock()
    update.callback_query.data = "set_currency_EUR"
    context = MagicMock()

    fake = FakeSupabase({'users': optional({'id': 'user-uuid'})})

    with patch('handlers.general.supabase', fake), \
         patch('handlers.general.profile_command', new_callable=AsyncMock) as mock_profile:

        await set_currency_callback(update, context)

    # The handler converts the balance server-side through the RPC rather
    # than writing the currency directly.
    assert fake.rpc_calls == [('change_user_currency', {
        'p_user_id': 'user-uuid',
        'p_new_currency': 'EUR',
    })]
    assert update.callback_query.answer.called
    mock_profile.assert_called_once()
