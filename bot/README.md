# BoostPilot Telegram Bot

The Python-based Telegram bot for BoostPilot. This bot provides a conversational interface for users to manage their profile, wallet, orders, and support tickets, as well as access the Mini App.

## Features

- **Profile Management**: View balance, status, and referral stats.
- **Wallet**: Add funds via Heleket gateway.
- **Orders**: Browse services, place orders, and track history.
- **Support**: Create and manage support tickets.
- **Promo**: Apply promo codes and manage referrals.
- **Mini App**: Direct access to the BoostPilot Mini App.

## Prerequisites

- Python 3.9+
- A Telegram Bot Token (from [@BotFather](https://t.me/BotFather))
- Supabase Project (URL and Service Role Key)
- Heleket Merchant Credentials (optional, for payments)

## Installation


1. Navigate to the `bot` directory:
   ```bash
   cd bot
   ```

2. Create a virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Create a `.env` file in the `bot` directory (or use the one in the project root):
   ```env
   BOT_TOKEN=your_telegram_bot_token
   SUPABASE_URL=your_supabase_url
   SUPABASE_KEY=your_supabase_service_role_key
   HELEKET_API_KEY=your_heleket_api_key
   HELEKET_SHOP_ID=your_heleket_shop_id
   HELEKET_MERCHANT_ID=your_heleket_merchant_id
   ADMIN_TELEGRAM_ID=your_telegram_id
   BOT_INTERNAL_KEY=your_secure_internal_key_at_least_32_chars
   WEB_APP_URL=https://your-deployment.vercel.app/miniapp
   WEBHOOK_URL=https://your-webhook-url.com
   PORT=8080
   ```

## Running the Bot

### Local Development (Polling)
If `WEBHOOK_URL` is not set, the bot will use polling.
```bash
python main.py
```

### Production (Webhook)
Set the `WEBHOOK_URL` to your server's address. The bot uses FastAPI to handle webhook requests from Telegram.
```bash
python main.py
```

## Project Structure

- `main.py`: Entry point, sets up the FastAPI server and Telegram application.
- `app.py`: FastAPI application configuration.
- `config.py`: Environment variable loading and validation.
- `database.py`: Supabase client initialization.
- `handlers/`: Telegram update handlers.
  - `onboarding.py`: `/start` and welcome flow.
  - `general.py`: Profile, help, and main menu.
  - `wallet.py`: Balance and payment handlers.
  - `orders.py`: Service browsing and order placement.
  - `tickets.py`: Support ticket management.
  - `promo.py`: Promo codes and referrals.
- `gateways/`: Payment gateway implementations.
- `tests/`: Unit tests for bot handlers.

it is that simple