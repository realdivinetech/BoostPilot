import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from handlers.wallet import balance_command, generate_payment_link_logic
import uuid

@pytest.mark.asyncio
async def test_balance_command():
    # Mock update and context
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.message.reply_text = AsyncMock()
    update.callback_query = None
    
    context = MagicMock()
    
    # Mock supabase responses
    mock_user_data = [{"id": "user-uuid", "balance": 50.0, "currency": "USD"}]
    mock_tx_data = [
        {"type": "add_fund", "amount": 10.0, "status": "completed", "created_at": "2023-01-01", "currency": "USD"},
        {"type": "order", "amount": 5.0, "status": "completed", "created_at": "2023-01-02", "currency": "USD"}
    ]
    
    with patch('handlers.wallet.supabase') as mock_supabase, \
         patch('handlers.wallet.get_price') as mock_get_price:
        
        # Mock user fetch
        mock_supabase.table().select().eq().execute.return_value = MagicMock(data=mock_user_data)
        # Mock transactions fetch
        mock_supabase.table().select().eq().order().limit().execute.return_value = MagicMock(data=mock_tx_data)
        
        # Mock get_price to return same values for simplicity
        mock_get_price.side_effect = lambda amt, curr: (amt, curr)
        
        await balance_command(update, context)
        
        # Verify supabase calls
        assert mock_supabase.table.called
        
        # Verify reply text contains balance
        args, kwargs = update.message.reply_text.call_args
        assert "50.00" in args[0]
        assert "add_fund" in args[0]
        assert "order" in args[0]

@pytest.mark.asyncio
async def test_generate_payment_link_logic():
    # Mock update and context
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.message = AsyncMock()
    update.callback_query = None
    
    context = MagicMock()
    
    # Mock supabase responses
    mock_user_data = {"id": "user-uuid", "currency": "USD"}
    
    with patch('handlers.wallet.supabase') as mock_supabase, \
         patch('handlers.wallet.get_price') as mock_get_price:
        
        # Mock user fetch
        mock_supabase.table().select().eq().single().execute.return_value = MagicMock(data=mock_user_data)
        # Mock transaction insert
        mock_supabase.table().insert().execute = MagicMock()
        
        # Mock get_price
        mock_get_price.return_value = (10.0, "USD")
        
        await generate_payment_link_logic(update, context, 10.0)
        
        # Verify transaction was inserted
        mock_supabase.table.assert_any_call("transactions")
        
        # Verify reply text contains payment link and reference
        args, kwargs = update.message.reply_text.call_args
        assert "Deposit Initiated" in args[0]
        assert "USD 10.00" in args[0]
        assert "boostpilot.app/pay/" in args[0]
