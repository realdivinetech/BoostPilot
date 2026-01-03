import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from handlers.promo import promo_entry, promo_input, promo_cancel, process_promo_redemption
from telegram import Update
from telegram.ext import ContextTypes, ConversationHandler

@pytest.mark.asyncio
async def test_promo_entry():
    update = AsyncMock()
    update.callback_query.answer = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()
    
    result = await promo_entry(update, context)
    
    assert result == 0 # PROMO_CODE state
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
    
    with patch('handlers.promo.supabase') as mock_supabase:
        mock_supabase.table().select().eq().single().execute.return_value = MagicMock(data=None)
        
        result = await process_promo_redemption(user, "INVALID")
        assert "Invalid promo code" in result

@pytest.mark.asyncio
async def test_process_promo_redemption_success():
    user = MagicMock()
    user.id = 12345678
    
    promo_data = {
        'id': 'promo-uuid',
        'code': 'SAVE10',
        'active': True,
        'max_uses': 100,
        'per_user_limit': 1,
        'discount_type': 'fixed',
        'value': 10.0
    }
    
    user_db_data = {'id': 'user-uuid'}
    
    with patch('handlers.promo.supabase') as mock_supabase:
        # Mock table calls to return a consistent mock that tracks calls
        mock_table = MagicMock()
        mock_supabase.table.return_value = mock_table
        
        # Use side_effect to return different values for different calls
        def table_side_effect(table_name):
            mock_exec = MagicMock()
            if table_name == "promos":
                mock_exec.select().eq().single().execute.return_value = MagicMock(data=promo_data)
            elif table_name == "promo_usages":
                # This mock needs to handle both select().eq().execute and select().eq().eq().execute
                mock_exec.select().eq().execute.return_value = MagicMock(count=0)
                mock_exec.select().eq().eq().execute.return_value = MagicMock(count=0)
            elif table_name == "users":
                mock_exec.select().eq().single().execute.return_value = MagicMock(data=user_db_data)
            
            # Ensure insert().execute() returns something valid
            mock_exec.insert().execute.return_value = MagicMock(data=None)
            return mock_exec

@pytest.mark.asyncio
async def test_referral_dashboard():
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.callback_query = AsyncMock()
    update.callback_query.edit_message_text = AsyncMock()
    context = MagicMock()
    context.bot.username = "BoostPilotBot"
    
    mock_user_data = {
        'id': 'user-uuid',
        'referral_code': 'REF123'
    }
    
    with patch('handlers.promo.supabase') as mock_supabase:
        mock_table = MagicMock()
        mock_supabase.table.return_value = mock_table
        
        # Mock user fetch
        mock_table.select().eq().single().execute.return_value = MagicMock(data=mock_user_data)
        # Mock referral count
        mock_table.select().eq().execute.return_value = MagicMock(count=5)
        
        from handlers.promo import referral_dashboard
        await referral_dashboard(update, context)
        
        update.callback_query.edit_message_text.assert_called_once()
        args, kwargs = update.callback_query.edit_message_text.call_args
        assert "Referral Program" in args[0]
        assert "REF123" in args[0]
        assert "t.me/BoostPilotBot?start=REF123" in args[0]
        assert "Referrals:** 5" in args[0]
        def table_side_effect(table_name):
        mock_supabase.table.side_effect = table_side_effect
        result = await process_promo_redemption(user, "SAVE10")
        
        assert "✅" in result
        assert "10.0" in result
        mock_supabase.rpc.assert_called_with("increment_balance", {"p_user_id": "user-uuid", "p_amount": 10.0})
