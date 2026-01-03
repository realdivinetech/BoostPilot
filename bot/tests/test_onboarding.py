import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from handlers.onboarding import start_command

@pytest.mark.asyncio
async def test_start_command():
    # Mock update and context
    update = AsyncMock()
    update.effective_user.id = 12345678
    update.effective_user.username = "testuser"
    update.effective_user.first_name = "Test"
    update.effective_user.last_name = "User"
    update.message.reply_text = AsyncMock()
    update.callback_query = None

    context = MagicMock()
    
    # Mock supabase
    with patch('handlers.onboarding.supabase') as mock_supabase:
        # Mock the select for existing user check
        mock_supabase.table().select().eq().execute.return_value = MagicMock(data=[])
        # Mock the upsert
        mock_supabase.table().upsert().execute = MagicMock(return_value=MagicMock(data=[{"id": 1}]))
        
        await start_command(update, context)
        
        # Verify supabase was called to upsert user
        mock_supabase.table.assert_called_with("users")
        
        # Verify reply was sent
        assert update.message.reply_text.called
        args, kwargs = update.message.reply_text.call_args
        assert "Welcome" in args[0] or "Hello" in args[0]
