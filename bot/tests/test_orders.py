import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from handlers.orders import services_list, search_input, SEARCH_QUERY
from telegram.ext import ConversationHandler

@pytest.mark.asyncio
async def test_services_list():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.message.reply_text = AsyncMock()
    update.callback_query = None
    
    context = MagicMock()
    
    mock_services_data = [
        {"category": "Instagram - Followers"},
        {"category": "Instagram - Likes"},
        {"category": "TikTok - Views"}
    ]
    
    with patch('handlers.orders.supabase') as mock_supabase:
        mock_supabase.table().select().eq().execute.return_value = MagicMock(data=mock_services_data)
        
        await services_list(update, context)
        
        assert mock_supabase.table.called
        args, kwargs = update.message.reply_text.call_args
        assert "Select a Platform" in args[0]
        # Check if platforms are in the keyboard
        reply_markup = kwargs.get('reply_markup')
        keyboard = reply_markup.inline_keyboard
        flat_keyboard = [button.text for row in keyboard for button in row]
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
    mock_user_data = {"currency": "USD"}
    
    with patch('handlers.orders.supabase') as mock_supabase, \
         patch('handlers.orders.get_price') as mock_get_price:
        
        # Mock search results
        mock_supabase.table().select().ilike().eq().limit().execute.return_value = MagicMock(data=mock_search_data)
        # Mock user currency fetch
        mock_supabase.table().select().eq().single().execute.return_value = MagicMock(data=mock_user_data)
        
        mock_get_price.return_value = (1.0, "USD")
        
        result = await search_input(update, context)
        
        assert result == ConversationHandler.END
        args, kwargs = update.message.reply_text.call_args
        assert "Results" in args[0]
        reply_markup = kwargs.get('reply_markup')
        assert "Instagram Followers" in reply_markup.inline_keyboard[0][0].text
