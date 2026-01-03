import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from handlers.tickets import ticket_menu, ticket_create_entry, enter_subject, enter_message, ticket_list, ticket_view
from telegram.ext import ConversationHandler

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
    
    mock_user_data = {'id': 'user-uuid'}
    mock_ticket_data = [{'id': 1}]
    
    with patch('handlers.tickets.supabase') as mock_supabase:
        mock_table = MagicMock()
        mock_supabase.table.return_value = mock_table
        
        # Mock user fetch
        mock_table.select().eq().single().execute.return_value = MagicMock(data=mock_user_data)
        # Mock ticket insert
        mock_table.insert().execute.return_value = MagicMock(data=mock_ticket_data)
        
        result = await enter_message(update, context)
        
        assert result == ConversationHandler.END
        assert "Ticket Created Successfully" in update.message.reply_text.call_args[0][0]
        # Check if ticket_messages insert was called
        assert mock_table.insert.called

@pytest.mark.asyncio
async def test_ticket_list():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.callback_query = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()
    
    mock_user_data = {'id': 'user-uuid'}
    mock_tickets_data = [
        {'id': 1, 'subject': 'Issue 1', 'status': 'open', 'created_at': '2024-01-01'},
        {'id': 2, 'subject': 'Issue 2', 'status': 'closed', 'created_at': '2024-01-02'}
    ]
    
    with patch('handlers.tickets.supabase') as mock_supabase:
        mock_table = MagicMock()
        mock_supabase.table.return_value = mock_table
        
        # Mock user fetch
        mock_table.select().eq().single().execute.return_value = MagicMock(data=mock_user_data)
        # Mock tickets fetch with order and limit
        mock_table.select().eq().order().limit().execute.return_value = MagicMock(data=mock_tickets_data)
        
        await ticket_list(update, context)
        
        update.callback_query.edit_message_text.assert_called_once()
        args, kwargs = update.callback_query.edit_message_text.call_args
        assert "My Tickets" in args[0]
        # Check if Issue 1 is in the labels of buttons
        reply_markup = kwargs.get('reply_markup')
        flat_keyboard = [button.text for row in reply_markup.inline_keyboard for button in row]
        assert any("Issue 1" in label for label in flat_keyboard)

@pytest.mark.asyncio
async def test_ticket_view():
    update = AsyncMock()
    update.callback_query.data = "ticket_view_1"
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()
    context.user_data = {}
    
    # Nested mock data to match select("*, ticket_messages(*)")
    mock_ticket_data = {
        'id': 1, 
        'subject': 'Issue 1', 
        'status': 'open',
        'ticket_messages': [
            {'sender': 'user', 'message': 'Help me', 'created_at': '2024-01-01T10:00:00'},
            {'sender': 'admin', 'message': 'Sure', 'created_at': '2024-01-01T11:00:00'}
        ]
    }
    
    with patch('handlers.tickets.supabase') as mock_supabase:
        mock_table = MagicMock()
        mock_supabase.table.return_value = mock_table
        
        # Mock ticket fetch with nested messages
        mock_table.select().eq().single().execute.return_value = MagicMock(data=mock_ticket_data)
        
        await ticket_view(update, context)
        
        update.callback_query.edit_message_text.assert_called_once()
        args, kwargs = update.callback_query.edit_message_text.call_args
        assert "Ticket Detail" in args[0]
        assert "Issue 1" in args[0]
        assert "Help me" in args[0]
        assert "Sure" in args[0]
        assert context.user_data['view_ticket_id'] == "1"
