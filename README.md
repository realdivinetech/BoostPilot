# BoostPilot 🚀

A complete, private Social Media Marketing (SMM) platform with a Telegram Bot interface and a Web Admin Dashboard.

## Project Structure

- **bot/**: Python Telegram Bot (Business Logic, User Interface)
- **admin/**: Next.js 14 Admin Dashboard (User & Order Management)
- **supabase/**: SQL Migrations & Edge Functions (Backend Logic)

## Prerequisites

1. **Supabase Project**: Create a new project at [supabase.com](https://supabase.com).
2. **Telegram Bot Token**: Get one from [@BotFather](https://t.me/BotFather).
3. **Python 3.10+** and **Node.js 18+**.

## Setup Instructions

### 1. Database Setup (Supabase)

1. Go to your Supabase project's **SQL Editor**.
2. Copy the content of `supabase/migrations/20240523000000_initial_schema.sql` and run it.
3. This will create all tables (users, orders, services, etc.) and RLS policies.

### 2. Edge Functions

Deploy the edge functions to Supabase:

```bash
cd supabase
supabase functions deploy place_order
supabase functions deploy webhook_heleket
```

*(Ensure you have the Supabase CLI installed and logged in)*

### 3. Telegram Bot

1. Navigate to `bot/`.
2. Copy `.env.example` to `.env` and fill in your credentials:
   - `TELEGRAM_TOKEN`
   - `SUPABASE_URL`
   - `SUPABASE_KEY` (Use Service Role Key for the bot to bypass RLS if needed, or ensure policies allow)
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run the bot:
   ```bash
   python main.py
   ```

### 4. Admin Dashboard

1. Navigate to `admin/`.
2. Copy `.env.local.example` to `.env.local` and fill in your credentials.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Run the development server:
   ```bash
   npm run dev
   ```
5. Open [http://localhost:3000](http://localhost:3000).

## Features Implemented

- **Bot**:
  - `/start`: Onboarding & User creation.
  - `/addfunds`: Mock payment flow (simulating Heleket).
  - `/services`: Browse categories and services.
  - `/order`: Wizard flow to place orders (Link -> Qty -> Confirm).
  - `/profile`: View balance and details.
- **Backend**:
  - `place_order`: Edge function to validate, charge, and place order.
  - `webhook_heleket`: Edge function to handle deposits.
  - Full SQL Schema with RLS and Audit Logs.
- **Admin**:
  - Users List.
  - Orders List.

## Next Steps

- Add real Heleket API integration.
- Connect to a real SMM Provider API in `place_order`.
- Implement Ticket system handlers.
