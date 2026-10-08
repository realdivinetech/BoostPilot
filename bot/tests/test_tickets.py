import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from handlers.tickets import ticket_menu, ticket_create_entry, enter_subject, enter_message, ticket_list, ticket_view
from telegram.ext import ConversationHandler

from tests.fake_supabase import FakeSupabase, optional

TICKETS = [
    {'id': 1, 'subject': 'Issue 1', 'status': 'open', 'created_at': '2024-01-01'},
    {'id': 2, 'subject': 'Issue 2', 'status': 'closed', 'created_at': '2024-01-02'},
]


@pytest.mark.asyncio
async def test_ticket_menu():
    update = AsyncMock()
    update.callback_query.answer = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()

    await ticket_menu(update, context)

    update.callback_query.answer.assert_called_once()
    args, kwargs = update.callback_query.edit_message_text.call_args
    assert "Support Tickets" in args[0]


@pytest.mark.asyncio
async def test_ticket_create_entry():
    update = AsyncMock()
    update.callback_query.answer = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()

    from handlers.tickets import SUBJECT
    result = await ticket_create_entry(update, context)

    assert result == SUBJECT
    update.callback_query.answer.assert_called_once()
    assert "New Support Ticket" in update.callback_query.edit_message_text.call_args[0][0]


@pytest.mark.asyncio
async def test_enter_subject():
    update = AsyncMock()
    update.message.text = "My Subject"
    update.message.reply_text = AsyncMock()
    context = MagicMock()
    context.user_data = {}

    from handlers.tickets import MESSAGE
    result = await enter_subject(update, context)

    assert result == MESSAGE
    assert context.user_data['ticket_subject'] == "My Subject"
    assert "Subject saved" in update.message.reply_text.call_args[0][0]


@pytest.mark.asyncio
async def test_enter_message_new_ticket():
    update = AsyncMock()
    update.message.text = "My detail message"
    update.effective_user.id = 12345678
    update.effective_user.username = "testuser"
    update.message.reply_text = AsyncMock()
    context = MagicMock()
    context.user_data = {'ticket_subject': 'My Subject'}
    context.bot.send_message = AsyncMock()

    fake = FakeSupabase({
        'users': optional({'id': 'user-uuid'}),
        'tickets': lambda q: [{'id': 1}],
        'ticket_messages': lambda q: [],
    })

    with patch('handlers.tickets.supabase', fake):
        result = await enter_message(update, context)

    assert result == ConversationHandler.END
    assert "Ticket Created Successfully" in update.message.reply_text.call_args[0][0]
    written = {c.name for c in fake.writes()}
    assert 'tickets' in written
    assert 'ticket_messages' in written


@pytest.mark.asyncio
async def test_ticket_list():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.callback_query = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()

    fake = FakeSupabase({
        'users': optional({'id': 'user-uuid'}),
        'tickets': lambda q: TICKETS,
    })

    with patch('handlers.tickets.supabase', fake):
        await ticket_list(update, context)

    update.callback_query.edit_message_text.assert_called_once()
    args, kwargs = update.callback_query.edit_message_text.call_args
    assert "Your Support Tickets" in args[0]
    reply_markup = kwargs.get('reply_markup')
    flat_keyboard = [button.text for row in reply_markup.inline_keyboard for button in row]
    assert any("Issue 1" in label for label in flat_keyboard)
    assert any("Issue 2" in label for label in flat_keyboard)


@pytest.mark.asyncio
async def test_ticket_list_empty():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.callback_query = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()

    fake = FakeSupabase({
        'users': optional({'id': 'user-uuid'}),
        'tickets': lambda q: [],
    })

    with patch('handlers.tickets.supabase', fake):
        await ticket_list(update, context)

    args, kwargs = update.callback_query.edit_message_text.call_args
    assert "My Tickets" in args[0]
    assert "haven't opened any support tickets" in args[0]


@pytest.mark.asyncio
async def test_ticket_view():
    update = AsyncMock()
    update.callback_query.data = "ticket_view_1"
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()
    context.user_data = {}

    mock_ticket_data = {
        'id': 1,
        'subject': 'Issue 1',
        'status': 'open',
        'user_id': 'user-uuid',
        'ticket_messages': [
            {'sender': 'user', 'message': 'Help me', 'created_at': '2024-01-01T10:00:00'},
            {'sender': 'admin', 'message': 'Sure', 'created_at': '2024-01-01T11:00:00'},
        ],
    }

    fake = FakeSupabase({
        'tickets': optional(mock_ticket_data),
        'users': optional({'id': 'user-uuid'}),
    })

    with patch('handlers.tickets.supabase', fake):
        result = await ticket_view(update, context)

    assert result == ConversationHandler.END
    update.callback_query.edit_message_text.assert_called_once()
    args, kwargs = update.callback_query.edit_message_text.call_args
    assert "Ticket Detail" in args[0]
    assert "Issue 1" in args[0]
    assert "Help me" in args[0]
    assert "Sure" in args[0]
    assert context.user_data['view_ticket_id'] == "1"


@pytest.mark.asyncio
async def test_ticket_view_denies_other_users():
    update = AsyncMock()
    update.callback_query.data = "ticket_view_1"
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()
    context.user_data = {}

    mock_ticket_data = {
        'id': 1,
        'subject': 'Issue 1',
        'status': 'open',
        'user_id': 'someone-else',
        'ticket_messages': [],
    }

    fake = FakeSupabase({
        'tickets': optional(mock_ticket_data),
        'users': optional({'id': 'user-uuid'}),
    })

    with patch('handlers.tickets.supabase', fake):
        result = await ticket_view(update, context)

    assert result == ConversationHandler.END
    args, _ = update.callback_query.edit_message_text.call_args
    assert "Ticket not found" in args[0]
