import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from handlers.promo import promo_entry, promo_input, promo_cancel, process_promo_redemption
from telegram import Update
from telegram.ext import ContextTypes, ConversationHandler

from tests.fake_supabase import FakeSupabase, counted, optional

PROMO_DATA = {
    'id': 'promo-uuid',
    'code': 'SAVE10',
    'is_active': True,
    'max_uses': 100,
    'per_user_limit': 1,
    'type': 'fixed',
    'discount_value': 10.0,
}


@pytest.mark.asyncio
async def test_promo_entry():
    update = AsyncMock()
    update.callback_query.answer = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()

    result = await promo_entry(update, context)

    assert result == 0  # PROMO_CODE state
    update.callback_query.answer.assert_called_once()
    args, kwargs = update.callback_query.edit_message_text.call_args
    assert "Redeem Promo Code" in args[0]


@pytest.mark.asyncio
async def test_promo_input_success():
    update = AsyncMock()
    update.message.text = "WELCOME2024"
    update.effective_user.id = 12345678
    update.message.reply_text = AsyncMock()
    context = MagicMock()

    mock_result_text = "✅ Promo code applied!"

    with patch('handlers.promo.process_promo_redemption', return_value=mock_result_text) as mock_process:
        result = await promo_input(update, context)

        assert result == ConversationHandler.END
        mock_process.assert_called_once_with(update.effective_user, "WELCOME2024")
        update.message.reply_text.assert_called_once()
        args, kwargs = update.message.reply_text.call_args
        assert mock_result_text in args[0]


@pytest.mark.asyncio
async def test_promo_cancel():
    update = AsyncMock()
    update.callback_query.answer = AsyncMock()
    context = MagicMock()

    with patch('handlers.general.profile_command', new_callable=AsyncMock) as mock_profile:
        result = await promo_cancel(update, context)

        assert result == ConversationHandler.END
        update.callback_query.answer.assert_called_once()
        mock_profile.assert_called_once()


@pytest.mark.asyncio
async def test_process_promo_redemption_invalid():
    user = MagicMock()
    user.id = 12345678

    fake = FakeSupabase({'promos': optional(None)})

    with patch('handlers.promo.supabase', fake):
        result = await process_promo_redemption(user, "INVALID")

    assert "Invalid promo code" in result
    assert not fake.rpc_calls


@pytest.mark.asyncio
async def test_process_promo_redemption_success():
    user = MagicMock()
    user.id = 12345678

    def promo_usages(query):
        if query.count_mode is not None:
            return None, 0
        return []

    fake = FakeSupabase({
        'promos': optional(PROMO_DATA),
        'promo_usages': promo_usages,
        'users': optional({'id': 'user-uuid'}),
        'transactions': lambda q: [],
    })

    with patch('handlers.promo.supabase', fake):
        result = await process_promo_redemption(user, "SAVE10")

    assert "✅" in result
    assert "10.00" in result
    assert fake.rpc_calls == [('increment_balance', {
        'p_user_id': 'user-uuid',
        'p_amount_usd': 10.0,
    })]
    # Usage + transaction are both persisted.
    written = {c.name for c in fake.writes()}
    assert written == {'promo_usages', 'transactions'}


@pytest.mark.asyncio
async def test_process_promo_redemption_percent_unsupported():
    user = MagicMock()
    user.id = 12345678

    percent_promo = dict(PROMO_DATA, type='percent')

    fake = FakeSupabase({
        'promos': optional(percent_promo),
        'promo_usages': lambda q: (None, 0) if q.count_mode is not None else [],
        'users': optional({'id': 'user-uuid'}),
    })

    with patch('handlers.promo.supabase', fake):
        result = await process_promo_redemption(user, "SAVE10")

    assert "not yet supported" in result
    assert not fake.rpc_calls


@pytest.mark.asyncio
async def test_referral_dashboard():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.callback_query = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()
    context.bot.username = "boost_pilotbot"

    fake = FakeSupabase({
        'users': optional({'id': 'user-uuid', 'referral_code': 'REF123'}),
        'user_referral_stats': optional({'referral_count': 5}),
        'transactions': lambda q: [],
        'settings': optional({'value': {'commission_pct': 5.0}}),
        'get_referral_leaderboard': lambda q: [],
    })

    with patch('handlers.promo.supabase', fake):
        from handlers.promo import referral_dashboard
        await referral_dashboard(update, context)

    update.callback_query.edit_message_text.assert_called_once()
    args, kwargs = update.callback_query.edit_message_text.call_args
    assert "Referral Program" in args[0]
    assert "REF123" in args[0]
    assert "t.me/boost_pilotbot?start=REF123" in args[0]
    assert "Total Referrals:** 5" in args[0]
