# BoostPilot 🚀

BoostPilot is a professional, private Social Media Marketing (SMM) automation platform. It combines a high-performance Telegram Mini App (TWA) for users, a comprehensive Web Admin Dashboard for operators, and a robust Supabase-powered backend.

## 🏗️ Architecture

BoostPilot is built with a modern, distributed architecture:

-   **Frontend (Next.js 16)**:
    -   **Public Website**: `/` - Official landing page, service catalog, and legal documentation.
    -   **Admin Dashboard**: `/admin` - Management interface for services, users, orders, and system settings.
    -   **Telegram Mini App (TWA)**: `/miniapp` - Responsive, tab-based mobile interface for end-users.
-   **Backend (Supabase)**:
    -   **Database**: PostgreSQL with Row-Level Security (RLS) and real-time capabilities.
    -   **Edge Functions**: Deno-based serverless functions for order placement, payment webhooks, and sync tasks.
    -   **Auth**: Secure Telegram-based authentication and Admin roles.
-   **Bot (Python)**:
    -   Telegram Bot for onboarding, deep-linking to the Mini App, and basic user notifications.

### 4. Configuration
1.  Update `src/config/site.ts` with your brand details, bot links, and legal entity info.

### 5. Deployment
-   **Vercel (Recommended)**: Connect your repository to Vercel. It will automatically detect Next.js and apply optimized build settings.
-   **Manual Build**: `npm run build` followed by `npm run start`.
-   **SEO**: Ensure `NEXT_PUBLIC_SITE_URL` is set in your environment for sitemap generation.

---

## ✨ Key Features

### 🌐 Public Website
-   **Modern Landing Page**: High-conversion design with hero, stats, and trust signals.
-   **Service Catalog**: Public-facing view of service categories and pricing.
-   **How It Works**: Clear step-by-step guide for new users.
-   **Legal Compliance**: NDPR-compliant Privacy Policy, Terms, Refund Policy, and Disclaimer.
-   **Consent UX**: Global privacy banner and checkout consent checkbox.
-   **SEO Optimized**: Meta tags, robots.txt, and sitemap.ts integration.

### 📱 Telegram Mini App (TWA)
-   **Modern UI**: Sleek, dark/light theme support with smooth transitions.
-   **Multi-Tab Interface**:
    -   **Home**: Active orders, announcements, and quick access.
    -   **Services**: Browse services by platform and category with favorites.
    -   **New Order**: Intuitive order placement with dynamic forms and price calculations.
    -   **Orders**: Detailed order history with real-time status updates (Refill, Cancel, etc.).
    -   **Support**: Integrated ticket system for direct communication.
    -   **Account**: Profile management, balance overview, and referral stats.
-   **Real-time Updates**: Order status and balance changes reflect instantly.
-   **Currency Support**: Automatic conversion between USD and local currencies with FX spread.

### 🛠️ Admin Dashboard
-   **Service Management**: Bulk import services from providers, sync prices, and manage markups.
-   **Order Control**: Full visibility into all orders with manual override capabilities.
-   **User Management**: Role-based access control (Owner, Admin, Moderator) and user stats.
-   **Financial Tools**: FX rate management, deposit history, and gateway configuration.
-   **Promotions**: Create and manage promo codes with usage limits.
-   **Announcements**: Publish global alerts and promotions to users.
-   **Media Library**: Centralized image management for platforms and categories.

### ⚙️ Automation & Backend
-   **Real-time Sync**: Automated cron jobs for syncing provider orders, balances, and service health.
-   **Atomic Transactions**: Robust PostgreSQL functions for handling order charges and refunds safely.
-   **Referral System**: Multi-tier referral rewards with automated commission tracking.
-   **Audit Logs**: Comprehensive logging for all administrative actions.

---

## 🚀 Getting Started

### Prerequisites
-   **Node.js 18+** & **npm**
-   **Python 3.10+** (for the Telegram Bot)
-   **Supabase Project** (Database + Edge Functions)
-   **Telegram Bot Token** (from @BotFather)

### 1. Database Setup
1.  The database is defined by `supabase/migrations/` — apply them in order with the CLI:
    ```bash
    supabase link --project-ref <ref>
    supabase db push
    ```
    For a brand-new project only, you may instead bootstrap from
    `supabase/consolidated/full_schema.sql` — a single consolidated replay of **every** migration
    (schema, RLS, functions, triggers, indexes, seed data, cron schedules, and all fixes) — then
    run `supabase migration repair --status applied` to mark the migrations as applied.
    Do not run both.
2.  Store the service-role key in the database vault so no SQL carries it in plaintext:
    ```sql
    SELECT vault.create_secret('<service-role-key>', 'SUPABASE_SERVICE_ROLE_KEY');
    ```
    The sync/cron helper functions read it from `vault.decrypted_secrets`. Never hardcode it.
3.  Deploy Edge Functions:
    ```bash
    cd supabase
    supabase functions deploy place_order
    supabase functions deploy sync_orders
    supabase functions deploy sync_services
    # ... and other functions in supabase/functions/
    ```

### 2. Next.js App Setup
1.  Install dependencies: `npm install`
2.  Configure `.env.local`:
    ```env
    NEXT_PUBLIC_SUPABASE_URL=your_url
    NEXT_PUBLIC_SUPABASE_ANON_KEY=your_key
    SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
    ```
3.  Run development server: `npm run dev`

### 3. Telegram Bot Setup
1.  Navigate to `bot/`.
2.  Install requirements: `pip install -r requirements.txt`
3.  Configure `.env`:
    ```env
    TELEGRAM_TOKEN=your_token
    SUPABASE_URL=your_url
    SUPABASE_KEY=your_key
    ```
4.  Run the bot: `python main.py`

---

## 📁 Project Structure

```text
├── bot/                # Python Telegram Bot
├── src/
│   ├── app/            # Next.js App Router (Admin & TWA routes)
│   ├── components/     # Shared UI components (Radix + Tailwind)
│   ├── features/       # Feature-based logic (Admin, MiniApp, etc.)
│   └── lib/            # Shared utilities and Supabase clients
├── supabase/
│   ├── migrations/     # Incremental SQL migrations
│   ├── functions/      # Edge Functions (TypeScript/Deno)
│   └── consolidated/   # Full schema snapshot
└── package.json        # Node.js dependencies and scripts
```

## 🛠️ Development Scripts
-   `npm run dev`: Start Next.js development server.
-   `npm run build`: Build for production.
-   `npm run typecheck`: Run TypeScript compiler check.
-   `npm run lint`: Run ESLint check.
-   `npm run test`: Run unit tests with Vitest.

---

## 📜 License
BoostPilot is a private project. All rights reserved.
