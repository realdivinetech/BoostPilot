import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from handlers.tickets import ticket_menu, ticket_create_entry, enter_subject, enter_message
from telegram import Update
from telegram.ext import ContextTypes, ConversationHandler

@pytest.mark.asyncio
async def test_ticket_menu_callback():
    update = AsyncMock()
    update.callback_query.answer = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()
    
    await ticket_menu(update, context)
    
    update.callback_query.answer.assert_called_once()
    update.callback_query.edit_message_text.assert_called_once()
    args, kwargs = update.callback_query.edit_message_text.call_args
    assert "Support Tickets" in args[0]

@pytest.mark.asyncio
async def test_ticket_create_entry():
    update = AsyncMock()
    update.callback_query.answer = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()
    
    result = await ticket_create_entry(update, context)
    
    assert result == 0 # SUBJECT state
    update.callback_query.answer.assert_called_once()
    assert "New Support Ticket" in update.callback_query.edit_message_text.call_args[0][0]

@pytest.mark.asyncio
async def test_enter_subject():
    update = AsyncMock()
    update.message.text = "Problem with order"
    update.message.reply_text = AsyncMock()
    context = MagicMock()
    context.user_data = {}
    
    result = await enter_subject(update, context)
    
    assert result == 1 # MESSAGE state
    assert context.user_data['ticket_subject'] == "Problem with order"
    update.message.reply_text.assert_called_once()
    assert "Subject saved" in update.message.reply_text.call_args[0][0]

@pytest.mark.asyncio
async def test_enter_message_new_ticket():
    update = AsyncMock()
    update.message.text = "The order has not started for 24 hours."
    update.effective_user.id = 12345678
    update.message.reply_text = AsyncMock()
    context = MagicMock()
    context.user_data = {'ticket_subject': 'Problem with order'}
    context.bot.send_message = AsyncMock()
    
    user_db_data = {'id': 'user-uuid'}
    ticket_db_data = {'id': 'ticket-uuid'}
    
    with patch('handlers.tickets.supabase') as mock_supabase, \
         patch('handlers.tickets.ADMIN_TELEGRAM_ID', 987654321):
        # Mock table calls to return a consistent mock that tracks calls
        mock_table = MagicMock()
        mock_supabase.table.return_value = mock_table
        
        # Mock user fetch
        mock_table.select().eq().single().execute.return_value = MagicMock(data=user_db_data)
        # Mock ticket insert
        mock_table.insert().execute.return_value = MagicMock(data=[ticket_db_data])
        
        result = await enter_message(update, context)
        
        assert result == ConversationHandler.END
        # Check if table was called with expected names
        table_calls = [call[0][0] for call in mock_supabase.table.call_args_list]
        assert "users" in table_calls
        assert "tickets" in table_calls
        assert "ticket_messages" in table_calls
        
        update.message.reply_text.assert_called_once()
        assert "Ticket Created Successfully" in update.message.reply_text.call_args[0][0]
        context.bot.send_message.assert_called_once()
