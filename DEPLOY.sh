#!/usr/bin/env bash
# TON Payment Integration - Deployment Script
# Copy and paste commands in order

echo "🚀 TON Payment Integration - Deployment Guide"
echo "================================================"
echo ""

# Step 1: Install dependencies
echo "Step 1: Installing dependencies..."
echo "Command:"
echo "npm install @tonconnect/ui @ton/ton @ton/crypto ton-core"
echo ""

# Step 2: Create environment file
echo "Step 2: Create .env.local with your config"
echo "Command:"
echo "cp .env.ton.example .env.local"
echo "# Then edit .env.local and fill in your values:"
echo "# - TON_WALLET_ADDRESS"
echo "# - TONCENTER_API_KEY"
echo "# - BOT_INTERNAL_KEY (generate with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\")"
echo "# - NEXT_PUBLIC_TON_CONNECT_MANIFEST"
echo "# - NEXT_PUBLIC_TON_WALLET_ADDRESS"
echo ""

# Step 3: Deploy edge function
echo "Step 3: Deploy Supabase edge function"
echo "Command:"
echo "supabase functions deploy process_ton_payment"
echo ""

# Step 4: Verify deployment
echo "Step 4: Verify edge function is deployed"
echo "Command:"
echo "supabase functions list"
echo "Look for 'process_ton_payment' in the output"
echo ""

# Step 5: Install dependencies
echo "Step 5: Build and test locally"
echo "Command:"
echo "npm run build"
echo "npm run dev"
echo ""

# Step 6: Test
echo "Step 6: Test in browser"
echo "Steps:"
echo "1. Open http://localhost:3000"
echo "2. Navigate to MiniApp"
echo "3. Go to Account → Add Funds"
echo "4. You should see TON payment option"
echo "5. Click 'Connect TON Wallet'"
echo "6. Select Tonkeeper (or your wallet)"
echo "7. Approve the connection"
echo "8. Enter amount and send test payment"
echo ""

# Step 7: Monitor
echo "Step 7: Monitor edge function logs"
echo "Command:"
echo "supabase functions logs process_ton_payment --limit 100"
echo ""

# Step 8: Check database
echo "Step 8: Verify transaction was recorded"
echo "Command:"
echo "# From Supabase dashboard -> SQL Editor:"
echo "SELECT * FROM transactions"
echo "WHERE metadata->>'gateway' = 'ton'"
echo "ORDER BY created_at DESC LIMIT 1;"
echo ""

echo "✅ Deployment Complete!"
echo ""
echo "📚 For more details, see:"
echo "   - TON_INTEGRATION_GUIDE.md"
echo "   - TON_QUICK_START.md"
echo "   - MULTI_NETWORK_GUIDE.md"
echo ""
