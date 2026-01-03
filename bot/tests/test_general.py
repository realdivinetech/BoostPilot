import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from handlers.general import profile_command, help_command, currency_menu, set_currency_callback

@pytest.mark.asyncio
async def test_profile_command():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.effective_user.username = "testuser"
    update.message.reply_text = AsyncMock()
    update.callback_query = None

    context = MagicMock()
    
    with patch('handlers.general.supabase') as mock_supabase, \
         patch('handlers.general.get_price') as mock_get_price:
        
        # Mock user data
        mock_supabase.table().select().eq().execute.return_value = MagicMock(data=[{
            'telegram_id': 12345678,
            'username': 'testuser',
            'balance': 100.0,
            'currency': 'USD',
            'loyalty_tier': 'bronze',
            'referral_code': 'REF123'
        }])
        
        mock_get_price.return_value = (100.0, 'USD')
        
        await profile_command(update, context)
        
        assert update.message.reply_text.called
        args, kwargs = update.message.reply_text.call_args
        assert "Your Profile" in args[0]
        assert "@testuser" in args[0]
        assert "USD 100.00" in args[0]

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
    
    with patch('handlers.general.supabase') as mock_supabase, \
         patch('handlers.general.profile_command') as mock_profile:
        
        await set_currency_callback(update, context)
        
        # Verify update call
        mock_supabase.table().update.assert_called_with({"currency": "EUR"})
        assert update.callback_query.answer.called
        assert mock_profile.called
