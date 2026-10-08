import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from telegram.ext import ConversationHandler

from handlers.wallet import balance_command, generate_payment_link_logic
from tests.fake_supabase import FakeSupabase, optional

GATEWAYS = {
    'value': {
        'heleket': {'enabled': True, 'min_deposit': None, 'max_deposit': None},
    },
}


@pytest.mark.asyncio
async def test_balance_command():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.message.reply_text = AsyncMock()
    update.callback_query = None

    context = MagicMock()

    user_row = {"id": "user-uuid", "balance": 50.0, "currency": "USD", "loyalty_tier": "bronze"}
    tx_rows = [
        {"type": "add_fund", "amount": 10.0, "status": "completed", "created_at": "2023-01-01", "currency": "USD"},
        {"type": "reward", "amount": 0.0, "status": "success", "created_at": "2023-01-02", "currency": "USD"},
        {"type": "order_charge", "amount": -5.0, "status": "success", "created_at": "2023-01-03", "currency": "USD"},
    ]

    fake = FakeSupabase({
        'users': optional(user_row),
        'transactions': lambda q: tx_rows,
    })

    with patch('handlers.wallet.supabase', fake), \
         patch('handlers.wallet.get_price') as mock_get_price:

        mock_get_price.side_effect = lambda amount, currency, **kwargs: (amount, currency)

        await balance_command(update, context)

    assert fake.was_called("users")
    assert fake.was_called("transactions")

    args, kwargs = update.message.reply_text.call_args
    assert "50.00" in args[0]
    # 'add_fund' must be escaped for legacy Markdown, otherwise Telegram
    # rejects the message with "Can't parse entities" (unbalanced '_').
    assert "add\\_fund" in args[0]
    assert "add_fund" not in args[0]
    # Credits (add_fund, reward) render green; debits (order_charge) red.
    assert "🟢 add\\_fund" in args[0]
    assert "🟢 reward" in args[0]
    assert "🔴 order\\_charge" in args[0]


@pytest.mark.asyncio
async def test_balance_command_unknown_user():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.message.reply_text = AsyncMock()
    update.callback_query = None

    context = MagicMock()

    fake = FakeSupabase({'users': optional(None)})

    with patch('handlers.wallet.supabase', fake):
        await balance_command(update, context)

    args, _ = update.message.reply_text.call_args
    assert "start the bot first" in args[0]


@pytest.mark.asyncio
async def test_generate_payment_link_logic():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.message = AsyncMock()
    update.callback_query = None

    context = MagicMock()

    invoice = {'id': 'inv-1', 'url': 'https://pay.example/inv-1', 'status': 'success'}

    fake = FakeSupabase({
        'settings': optional(GATEWAYS),
        'users': optional({"id": "user-uuid", "currency": "USD"}),
        'transactions': lambda q: [],
    })

    with patch('handlers.wallet.supabase', fake), \
         patch('handlers.wallet.get_price') as mock_get_price, \
         patch('handlers.wallet.heleket.create_invoice',
               new_callable=AsyncMock, return_value=invoice):

        mock_get_price.return_value = (10.0, "USD")

        result = await generate_payment_link_logic(update, context, 10.0)

    assert result == ConversationHandler.END

    # The pending transaction must be recorded so the webhook can find it.
    inserts = [c for c in fake.writes() if c.name == 'transactions' and c.op == 'insert']
    assert len(inserts) == 1
    assert inserts[0].payload['amount'] == 10.0
    assert inserts[0].payload['reference']

    args, kwargs = update.message.reply_text.call_args
    assert "Payment Link Generated!" in args[0]
    assert "USD 10.00" in args[0]

    # The payment URL is exposed as a button, not inline text.
    reply_markup = kwargs.get('reply_markup')
    urls = [btn.url for row in reply_markup.inline_keyboard for btn in row if btn.url]
    assert invoice['url'] in urls


@pytest.mark.asyncio
async def test_generate_payment_link_gateway_disabled():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.message = AsyncMock()
    update.callback_query = None

    context = MagicMock()

    disabled = {'value': {'heleket': {'enabled': False}}}
    fake = FakeSupabase({'settings': optional(disabled)})

    with patch('handlers.wallet.supabase', fake):
        result = await generate_payment_link_logic(update, context, 10.0)

    assert result == ConversationHandler.END
    args, _ = update.message.reply_text.call_args
    assert "disabled" in args[0]
    assert not fake.writes()
