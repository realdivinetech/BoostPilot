import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from handlers.orders import services_list, show_subcategories, search_input, SEARCH_QUERY, confirm_order
from telegram.ext import ConversationHandler

from tests.fake_supabase import FakeSupabase, optional

PLATFORMS = [
    {"id": 1, "name": "Instagram"},
    {"id": 2, "name": "TikTok"},
]


@pytest.mark.asyncio
async def test_services_list():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.message.reply_text = AsyncMock()
    update.callback_query = None

    context = MagicMock()

    fake = FakeSupabase({
        'platforms': lambda q: PLATFORMS,
        'services': lambda q: [{'platform_id': 1}, {'platform_id': 2}],
    })

    with patch('handlers.orders.supabase', fake):
        await services_list(update, context)

    assert fake.was_called("platforms")
    args, kwargs = update.message.reply_text.call_args
    assert "Select a Platform" in args[0]
    reply_markup = kwargs.get('reply_markup')
    flat_keyboard = [button.text for row in reply_markup.inline_keyboard for button in row]
    assert any("Instagram" in label for label in flat_keyboard)
    assert any("TikTok" in label for label in flat_keyboard)


@pytest.mark.asyncio
async def test_search_input():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.message.text = "followers"
    update.message.reply_text = AsyncMock()

    context = MagicMock()

    mock_search_data = [
        {"id": 1, "name": "Instagram Followers", "category": "Instagram - Followers", "rate_per_1000_base": 1.0}
    ]

    fake = FakeSupabase({
        'services': lambda q: mock_search_data,
        'users': optional({"currency": "USD"}),
    })

    with patch('handlers.orders.supabase', fake), \
         patch('handlers.orders.get_price') as mock_get_price:

        mock_get_price.return_value = (1.0, "USD")

        result = await search_input(update, context)

    assert result == ConversationHandler.END
    args, kwargs = update.message.reply_text.call_args
    assert "Results" in args[0]
    reply_markup = kwargs.get('reply_markup')
    assert "Instagram Followers" in reply_markup.inline_keyboard[0][0].text


@pytest.mark.asyncio
async def test_confirm_order():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.callback_query = AsyncMock()
    update.callback_query.data = "confirm_order"

    context = MagicMock()
    context.user_data = {
        'service_id': 1,
        'link': 'https://instagram.com/test',
        'quantity': 100,
        'promo_code': None
    }

    with patch('handlers.orders.supabase') as mock_supabase:
        mock_supabase.table().select().eq().single().execute.return_value = MagicMock(data={'id': 'user-uuid'})
        mock_supabase.functions.invoke.return_value = MagicMock(data={
            'success': True,
            'order': {'id': 'order-123'}
        })

        result = await confirm_order(update, context)

    assert result == ConversationHandler.END
    assert update.callback_query.edit_message_text.called
    args, kwargs = update.callback_query.edit_message_text.call_args
    assert "Order Placed Successfully" in args[0]
    assert "order-123" in args[0]


@pytest.mark.asyncio
async def test_show_subcategories():
    update = AsyncMock()
    update.callback_query.data = "plat_1"
    update.callback_query.answer = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()

    categories = [
        {"id": 11, "name": "Followers"},
        {"id": 12, "name": "Likes"},
    ]

    fake = FakeSupabase({
        'platforms': optional({"name": "Instagram"}),
        'categories': lambda q: categories,
        'services': lambda q: [{"category_id": 11}, {"category_id": 12}],
    })

    with patch('handlers.orders.supabase', fake):
        await show_subcategories(update, context)

    update.callback_query.answer.assert_called_once()
    args, kwargs = update.callback_query.edit_message_text.call_args
    assert "Instagram" in args[0]
    reply_markup = kwargs.get('reply_markup')
    flat_keyboard = [button.text for row in reply_markup.inline_keyboard for button in row]
    assert any("Followers" in label for label in flat_keyboard)
    assert any("Likes" in label for label in flat_keyboard)


@pytest.mark.asyncio
async def test_show_services_in_category():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.callback_query.data = "sub_1::11"
    update.callback_query.answer = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()

    services = [
        {"id": 1, "name": "Insta Follower 1", "category_id": 11, "rate_per_1000_base": 1.0}
    ]

    fake = FakeSupabase({
        'categories': optional({"name": "Followers"}),
        'services': lambda q: services,
        'users': optional({"currency": "USD"}),
    })

    with patch('handlers.orders.supabase', fake), \
         patch('handlers.orders.get_price') as mock_get_price:

        mock_get_price.return_value = (1.0, "USD")

        from handlers.orders import show_services_in_category
        await show_services_in_category(update, context)

    update.callback_query.answer.assert_called_once()
    args, kwargs = update.callback_query.edit_message_text.call_args
    assert "Followers" in args[0]
    reply_markup = kwargs.get('reply_markup')
    flat_keyboard = [button.text for row in reply_markup.inline_keyboard for button in row]
    assert any("Insta Follower 1" in label for label in flat_keyboard)


@pytest.mark.asyncio
async def test_show_services_in_legacy_cat_id():
    # Old messages still carry cat_{id} buttons; they must resolve via
    # category_id like modern sub_ buttons, not the deprecated text column.
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.callback_query.data = "cat_11"
    update.callback_query.answer = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()

    services = [
        {"id": 1, "name": "Insta Follower 1", "category_id": 11, "rate_per_1000_base": 1.0}
    ]

    fake = FakeSupabase({
        'categories': optional({"name": "Followers"}),
        'services': lambda q: services,
        'users': optional({"currency": "USD"}),
    })

    with patch('handlers.orders.supabase', fake), \
         patch('handlers.orders.get_price') as mock_get_price:
        mock_get_price.return_value = (1.0, "USD")
        from handlers.orders import show_services_in_category
        await show_services_in_category(update, context)

    update.callback_query.answer.assert_called_once()
    args, _ = update.callback_query.edit_message_text.call_args
    assert "Followers" in args[0]


@pytest.mark.asyncio
async def test_show_services_in_legacy_cat_name():
    # cat_{name} buttons from the oldest messages resolve by looking up the
    # category name -> id, then use the modern id-based query.
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.callback_query.data = "cat_Followers"
    update.callback_query.answer = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()

    services = [
        {"id": 1, "name": "Insta Follower 1", "category_id": 11, "rate_per_1000_base": 1.0}
    ]

    fake = FakeSupabase({
        'categories': optional({"id": 11, "name": "Followers"}),
        'services': lambda q: services,
        'users': optional({"currency": "USD"}),
    })

    with patch('handlers.orders.supabase', fake), \
         patch('handlers.orders.get_price') as mock_get_price:
        mock_get_price.return_value = (1.0, "USD")
        from handlers.orders import show_services_in_category
        await show_services_in_category(update, context)

    update.callback_query.answer.assert_called_once()
    args, _ = update.callback_query.edit_message_text.call_args
    assert "Followers" in args[0]


@pytest.mark.asyncio
async def test_legacy_cat_unresolvable_gives_feedback():
    # A cat_ button whose category no longer exists must show a toast on the
    # FIRST answer (Telegram rejects a second answer) and never query services.
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.callback_query.data = "cat_Gone"
    update.callback_query.answer = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()

    fake = FakeSupabase({
        'categories': optional({"name": "Something Else"}),
    })

    with patch('handlers.orders.supabase', fake):
        from handlers.orders import show_services_in_category
        await show_services_in_category(update, context)

    update.callback_query.answer.assert_called_once()
    args, kwargs = update.callback_query.answer.call_args
    assert "no longer available" in args[0]
    assert kwargs.get("show_alert") is False
    update.callback_query.edit_message_text.assert_not_called()
