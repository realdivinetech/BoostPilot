'use client';

import React from 'react';
import Image from 'next/image';
import { 
  User as UserIcon, 
  Wallet, 
  ShoppingCart, 
  Copy, 
  Plus, 
  ExternalLink, 
  LifeBuoy,
  Zap,
  RefreshCcw,
  Minus,
  ChevronLeft,
  Layers
} from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { formatPrice } from '../../utils';

interface AccountTabProps {
  theme: 'dark' | 'light';
  loading: boolean;
  user: any;
  referralStats: any;
  referralLink: string;
  referralLeaderboard: any[];
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
  selectedLanguage: string;
  setSelectedLanguage: (lang: string) => void;
  toggleTheme: () => void;
  allowedCurrencies: string[];
  handleCurrencyChange: (curr: string) => void;
  isUpdatingCurrency: boolean;
  handleAddFunds: () => void;
  handleTabChange: (tab: string) => void;
  getPrice: (amount: number, currency?: string) => { amount: number; currency: string };
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
  AccountSkeleton: React.ComponentType<{ theme: 'dark' | 'light' }>;
  paymentAmount: number;
  setPaymentAmount: (amount: number) => void;
  selectedGateway: string;
  setSelectedGateway: (gateway: string) => void;
  isCreatingInvoice: boolean;
  handleCreateInvoice: () => void;
  showAddFundsForm: boolean;
  setShowAddFundsForm: (show: boolean) => void;
  transactions: any[];
  setHistoryView: (view: 'orders' | 'transactions') => void;
}

export const AccountTab: React.FC<AccountTabProps> = ({
  theme,
  loading,
  user,
  referralStats,
  referralLink,
  referralLeaderboard,
  notificationsEnabled,
  setNotificationsEnabled,
  selectedLanguage,
  setSelectedLanguage,
  toggleTheme,
  allowedCurrencies,
  handleCurrencyChange,
  isUpdatingCurrency,
  handleAddFunds,
  handleTabChange,
  getPrice,
  triggerHaptic,
  AccountSkeleton,
  paymentAmount,
  setPaymentAmount,
  selectedGateway,
  setSelectedGateway,
  isCreatingInvoice,
  handleCreateInvoice,
  showAddFundsForm,
  setShowAddFundsForm,
  transactions,
  setHistoryView
}) => {
  if (loading) {
    return <AccountSkeleton theme={theme} />;
  }

  if (showAddFundsForm) {
    return (
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
        <div className="flex items-center gap-4 px-1">
          <button 
            onClick={() => {
              setShowAddFundsForm(false);
              triggerHaptic('light');
            }}
            className={`p-3 rounded-2xl transition-all ${
              theme === 'dark' ? 'bg-white/5 text-white hover:bg-white/10' : 'bg-white shadow-sm text-gray-900 hover:bg-gray-50'
            }`}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h2 className={`text-xl font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>Add Funds</h2>
            <p className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>Top up your balance</p>
          </div>
        </div>

        {/* Current Balance Card */}
        <div className={`p-8 rounded-[40px] border relative overflow-hidden ${
          theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-xl shadow-blue-900/5'
        }`}>
          <div className="relative z-10">
            <p className={`text-[10px] font-black uppercase tracking-[0.3em] mb-2 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>Current Balance</p>
            <div className={`text-4xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
              {(() => {
                const price = getPrice(user?.balance || 0);
                return formatPrice(price.amount, price.currency, true);
              })()}
            </div>
          </div>
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <Wallet className={`w-24 h-24 ${theme === 'dark' ? 'text-white' : 'text-blue-600'}`} />
          </div>
        </div>

        {/* Amount Selection */}
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-3">
            {[10, 25, 50, 100, 250, 500].map(amount => (
              <button
                key={amount}
                onClick={() => {
                  setPaymentAmount(amount);
                  triggerHaptic('selection');
                }}
                className={`py-4 rounded-2xl text-[11px] font-black transition-all border ${
                  paymentAmount === amount 
                    ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20 scale-95' 
                    : theme === 'dark' 
                      ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                      : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50 shadow-sm'
                }`}
              >
                {formatPrice(amount, 'USD', true)}
              </button>
            ))}
          </div>

          <div className="relative">
            <span className="absolute left-5 top-1/2 -translate-y-1/2 text-[10px] font-black text-blue-500">USD</span>
            <input 
              type="number"
              value={paymentAmount || ''}
              onChange={(e) => setPaymentAmount(parseFloat(e.target.value) || 0)}
              placeholder="Custom amount..."
              className={`w-full pl-14 pr-6 py-5 rounded-2xl text-[11px] font-black focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all ${
                theme === 'dark' ? 'bg-white/5 border-white/10 text-white placeholder:text-white/10' : 'bg-gray-50 border-gray-200 text-gray-900'
              }`}
            />
          </div>
        </div>

        {/* Gateway Selection */}
        <div className="space-y-4">
          <label className={`text-[10px] font-black uppercase tracking-widest px-1 ${
            theme === 'dark' ? 'text-white/40' : 'text-gray-400'
          }`}>Select Payment Gateway</label>
          <div className="space-y-3">
            <button
              onClick={() => {
                setSelectedGateway('heleket');
                triggerHaptic('selection');
              }}
              className={`w-full p-5 rounded-2xl border transition-all flex items-center justify-between group ${
                selectedGateway === 'heleket'
                  ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20'
                  : theme === 'dark' ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' : 'bg-gray-50 border-gray-200 text-gray-500'
              }`}
            >
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  selectedGateway === 'heleket' ? 'bg-white/20' : theme === 'dark' ? 'bg-white/5' : 'bg-white'
                }`}>
                  <Zap className={`w-5 h-5 ${selectedGateway === 'heleket' ? 'text-white' : 'text-blue-500'}`} />
                </div>
                <div className="text-left">
                  <span className="text-sm font-black uppercase tracking-tight block">Heleket Pay</span>
                  <span className={`text-[9px] font-black uppercase tracking-widest opacity-60`}>Crypto • Instant • Low Fee</span>
                </div>
              </div>
              <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                selectedGateway === 'heleket' ? 'border-white bg-white text-blue-600' : 'border-current opacity-20'
              }`}>
                {selectedGateway === 'heleket' && <div className="w-2 h-2 bg-blue-600 rounded-full" />}
              </div>
            </button>
          </div>
        </div>

        <div className="pt-4">
          <button 
            onClick={handleCreateInvoice}
            disabled={isCreatingInvoice || paymentAmount < 1}
            className="w-full py-6 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black uppercase tracking-[0.3em] rounded-[24px] shadow-2xl shadow-blue-600/30 border border-white/20 active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:grayscale"
          >
            {isCreatingInvoice ? (
              <>
                <RefreshCcw className="w-5 h-5 animate-spin" />
                <span className="text-sm">INITIALIZING...</span>
              </>
            ) : (
              <>
                <ExternalLink className="w-5 h-5" />
                <span className="text-sm">PROCEED TO PAYMENT</span>
              </>
            )}
          </button>
          <p className={`text-[8px] font-black uppercase tracking-[0.2em] mt-4 opacity-40 text-center`}>
            You will be redirected to the secure payment portal
          </p>
        </div>

        {/* Transaction History */}
        <div className="space-y-4">
          <div className="flex justify-between items-center px-4">
            <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] ${
              theme === 'dark' ? 'text-white/40' : 'text-gray-400'
            }`}>Recent Transactions</h3>
            <button 
              onClick={() => {
                setHistoryView('transactions');
                handleTabChange('orders');
              }}
              className="text-[9px] font-black text-blue-500 uppercase tracking-widest hover:underline"
            >
              View All
            </button>
          </div>
          <div className="space-y-3">
            {transactions.length === 0 ? (
              <div className={`p-10 text-center rounded-[32px] border border-dashed ${
                theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
              }`}>
                <p className={`text-[10px] font-black uppercase tracking-widest opacity-40`}>No recent transactions</p>
              </div>
            ) : (
              transactions.slice(0, 5).map(tx => (
                <div key={tx.id} className={`p-4 rounded-3xl border flex items-center justify-between ${
                  theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100'
                }`}>
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      tx.status === 'success' ? 'bg-green-500/10 text-green-500' : 
                      tx.status === 'pending' ? 'bg-amber-500/10 text-amber-500' : 'bg-red-500/10 text-red-500'
                    }`}>
                      {tx.type === 'add_fund' ? <Plus className="w-5 h-5" /> : 
                       tx.type === 'refund' ? <Plus className="w-5 h-5" /> : <Minus className="w-5 h-5" />}
                    </div>
                    <div>
                      <span className={`text-xs font-black uppercase tracking-tight block ${
                        theme === 'dark' ? 'text-white' : 'text-gray-900'
                      }`}>
                        {tx.type === 'add_fund' ? `Deposit via ${tx.metadata?.gateway || 'Heleket'}` : 
                         tx.type === 'order_charge' ? 'Service Payment' :
                         tx.type === 'refund' ? 'Refund Credited' : 
                         tx.type === 'adjustment' ? 'Balance Adjustment' : tx.type.replace('_', ' ')}
                      </span>
                      <span className={`text-[9px] font-black uppercase tracking-widest opacity-40`}>
                        {new Date(tx.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`text-sm font-black block ${
                      tx.type === 'add_fund' || tx.type === 'refund' ? 'text-green-500' : 'text-red-500'
                    }`}>
                      {tx.type === 'add_fund' || tx.type === 'refund' ? '+' : '-'}{(() => {
                        const price = getPrice(Math.abs(tx.amount || 0));
                        return formatPrice(price.amount, price.currency, true);
                      })()}
                    </span>
                    <span className={`text-[8px] font-black uppercase tracking-widest opacity-40`}>{tx.status}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
      {/* Profile Card */}
      <div className="relative bg-gradient-to-br from-blue-600 to-indigo-700 rounded-[40px] p-8 text-center overflow-hidden shadow-2xl shadow-blue-600/20 border border-white/10">
        {/* Decorative Background */}
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '32px 32px' }}></div>
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-indigo-400/20 rounded-full blur-3xl"></div>

        <div className="relative z-10 space-y-4">
          <div className="relative inline-block">
            {user?.photo_url ? (
              <Image 
                src={user.photo_url} 
                alt="Profile" 
                width={96} 
                height={96} 
                className={`w-24 h-24 rounded-[32px] border-4 shadow-2xl mx-auto object-cover ${
                  theme === 'dark' ? 'border-white/20' : 'border-white shadow-blue-900/10'
                }`} 
              />
            ) : (
              <div className={`w-24 h-24 backdrop-blur-md rounded-[32px] flex items-center justify-center mx-auto border-4 shadow-2xl ${
                theme === 'dark' ? 'bg-white/10 border-white/20' : 'bg-white border-white shadow-blue-900/10'
              }`}>
                <UserIcon className={`w-12 h-12 ${theme === 'dark' ? 'text-white' : 'text-gray-400'}`} />
              </div>
            )}
            <div className={`absolute -bottom-2 -right-2 bg-green-500 w-6 h-6 rounded-full border-4 shadow-lg ${
              theme === 'dark' ? 'border-[#0A0A0A]' : 'border-white'
            }`}></div>
          </div>
          
          <div className="space-y-1">
            <h2 className="text-2xl font-black uppercase tracking-tight text-white">
              {user?.first_name ? `${user.first_name} ${user.last_name || ''}` : `@${user?.username || 'Pilot'}`}
            </h2>
            <div className="flex items-center justify-center gap-2">
              <Badge className="border-none text-[9px] font-black uppercase tracking-widest px-3 py-1 bg-white/10 hover:bg-white/20 text-white/80">
                ID: {user?.telegram_id}
              </Badge>
              <Badge className="bg-blue-400 text-blue-900 border-none text-[9px] font-black uppercase tracking-widest px-3 py-1">
                Verified
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-4">
        <div className={`p-6 rounded-[32px] border backdrop-blur-md relative overflow-hidden ${
          theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-sm'
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-500/10 rounded-xl flex items-center justify-center">
                <Wallet className="w-4 h-4 text-blue-400" />
              </div>
              <span className={`text-[10px] font-black uppercase tracking-widest ${
                theme === 'dark' ? 'text-white/20' : 'text-gray-400'
              }`}>Balance</span>
            </div>
            <button 
              onClick={handleAddFunds}
              className="px-3 py-1 rounded-lg bg-blue-600 text-[10px] font-black uppercase tracking-widest text-white hover:bg-blue-700 transition-colors"
            >
              Top Up
            </button>
          </div>
          <div className={`text-2xl font-black ${
            theme === 'dark' ? 'text-white' : 'text-gray-900'
          }`}>{(() => {
            const price = getPrice(user?.balance || 0);
            return formatPrice(price.amount, price.currency, true);
          })()}</div>
          <p className="text-[9px] font-bold text-green-500/60 uppercase tracking-widest mt-1">Ready to boost</p>
        </div>
        
        <div className={`p-6 rounded-[32px] border backdrop-blur-md ${
          theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-sm'
        }`}>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 bg-purple-500/10 rounded-xl flex items-center justify-center">
              <Layers className="w-4 h-4 text-purple-400" />
            </div>
            <span className={`text-[10px] font-black uppercase tracking-widest ${
              theme === 'dark' ? 'text-white/20' : 'text-gray-400'
            }`}>Invested</span>
          </div>
          <div className={`text-2xl font-black ${
            theme === 'dark' ? 'text-white' : 'text-gray-900'
          }`}>{(() => {
            const price = getPrice(user?.spent_balance || 0);
            return formatPrice(price.amount, price.currency, true);
          })()}</div>
          <p className={`text-[9px] font-bold uppercase tracking-widest mt-1 ${
            theme === 'dark' ? 'text-white/20' : 'text-gray-400'
          }`}>Lifetime value</p>
        </div>
      </div>

      {/* Currency Selector */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] ${
            theme === 'dark' ? 'text-white/40' : 'text-gray-400'
          }`}>Display Currency</h3>
          {isUpdatingCurrency && (
            <div className="h-3 w-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4">
          {allowedCurrencies.map(curr => (
            <button
              key={curr}
              onClick={() => {
                handleCurrencyChange(curr);
                triggerHaptic('selection');
              }}
              disabled={isUpdatingCurrency}
              className={`flex-shrink-0 px-6 py-3 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all border ${
                user?.currency === curr 
                  ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20 scale-95' 
                  : theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'
                    : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
              } ${isUpdatingCurrency ? 'opacity-50' : ''}`}
            >
              {curr}
            </button>
          ))}
        </div>
      </div>

      {/* Profile Details */}
      <div className={`p-6 rounded-[32px] border ${
        theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-sm'
      }`}>
        <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] mb-4 ${
          theme === 'dark' ? 'text-white/40' : 'text-gray-400'
        }`}>Profile Information</h3>
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <span className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>Username</span>
            <span className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>@{user?.username || 'N/A'}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>Telegram ID</span>
            <span className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{user?.telegram_id || 'N/A'}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>Email</span>
            <span className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{user?.email || 'Not Linked'}</span>
          </div>
        </div>
      </div>

      {/* Referral System */}
      <div className="space-y-4">
        <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 ${
          theme === 'dark' ? 'text-white/40' : 'text-gray-400'
        }`}>Referral Program</h3>
        
        <div className={`p-6 rounded-[32px] border bg-gradient-to-br from-blue-600/10 to-indigo-600/10 ${
          theme === 'dark' ? 'border-blue-500/20' : 'border-blue-100 shadow-sm'
        }`}>
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div className="space-y-1">
                <p className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                  {referralStats?.totalReferrals || 0}
                </p>
                <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>Total Referrals</p>
              </div>
              <div className="text-right space-y-1">
                <p className={`text-2xl font-black ${theme === 'dark' ? 'text-green-400' : 'text-green-600'}`}>
                  {formatPrice(referralStats?.totalEarnings || 0, 'USD', true)}
                </p>
                <p className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>Total Earned</p>
              </div>
            </div>

            <div className="space-y-3">
              <p className={`text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>Your Invite Link</p>
              <div className={`flex items-center gap-2 p-4 rounded-2xl border ${
                theme === 'dark' ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-gray-100'
              }`}>
                <span className={`text-[10px] font-bold truncate flex-1 ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'}`}>
                  {referralLink || 'Generating link...'}
                </span>
                <button 
                  onClick={() => {
                    if (referralLink) {
                      navigator.clipboard.writeText(referralLink);
                      triggerHaptic('success');
                    }
                  }}
                  className={`p-2 rounded-xl transition-all ${
                    theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-white' : 'bg-white shadow-sm hover:bg-gray-50 text-gray-900'
                  }`}
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {referralLeaderboard && referralLeaderboard.length > 0 && (
              <div className="space-y-3">
                <p className={`text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>Top Referrers</p>
                <div className="space-y-2">
                  {referralLeaderboard.map((ref, idx) => (
                    <div key={ref.user_id} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className={`text-[10px] font-black ${idx === 0 ? 'text-yellow-500' : theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>#{idx + 1}</span>
                        <span className={`text-xs font-bold ${theme === 'dark' ? 'text-white/80' : 'text-gray-700'}`}>{ref.first_name}</span>
                      </div>
                      <span className={`text-[10px] font-black ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'}`}>{ref.referral_count} Refs</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Settings */}
      <div className="space-y-4">
        <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 ${
          theme === 'dark' ? 'text-white/40' : 'text-gray-400'
        }`}>Settings</h3>
        
        <div className={`p-6 rounded-[32px] border ${
          theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-sm'
        }`}>
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className={`text-[10px] font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>Notifications</p>
                <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>Order updates & News</p>
              </div>
              <button 
                onClick={() => {
                  setNotificationsEnabled(!notificationsEnabled);
                  triggerHaptic('selection');
                }}
                className={`w-12 h-6 rounded-full transition-all relative ${
                  notificationsEnabled ? 'bg-blue-600' : theme === 'dark' ? 'bg-white/10' : 'bg-gray-200'
                }`}
              >
                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${
                  notificationsEnabled ? 'left-7' : 'left-1'
                }`}></div>
              </button>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className={`text-[10px] font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>Language</p>
                <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>Interface language</p>
              </div>
              <select 
                value={selectedLanguage}
                onChange={(e) => {
                  setSelectedLanguage(e.target.value);
                  triggerHaptic('selection');
                }}
                className={`bg-transparent text-[11px] font-black uppercase tracking-widest border-none focus:ring-0 ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'}`}
              >
                <option value="English">English</option>
                <option value="Russian">Russian</option>
                <option value="Turkish">Turkish</option>
                <option value="Arabic">Arabic</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className={`text-[10px] font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>App Theme</p>
                <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>Light or Dark mode</p>
              </div>
              <button 
                onClick={toggleTheme}
                className={`px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest border transition-all ${
                  theme === 'dark' ? 'bg-white/5 border-white/10 text-white hover:bg-white/10' : 'bg-gray-100 border-gray-200 text-gray-900 hover:bg-gray-200'
                }`}
              >
                {theme === 'dark' ? '🌙 Dark' : '☀️ Light'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="space-y-4">
        <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 ${
          theme === 'dark' ? 'text-white/40' : 'text-gray-400'
        }`}>Management</h3>
        <div className="grid grid-cols-1 gap-3">
          <button 
            onClick={handleAddFunds}
            className={`flex items-center justify-between w-full p-5 rounded-[24px] transition-all active:scale-[0.98] group border ${
            theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/10' : 'bg-white border-gray-100 hover:bg-gray-50 shadow-sm'
          }`}>
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                theme === 'dark' ? 'bg-blue-500/10 text-blue-500 group-hover:bg-blue-600 group-hover:text-white' : 'bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white'
              }`}>
                <Plus className="w-5 h-5" />
              </div>
              <div className="text-left">
                <span className={`text-sm font-black uppercase tracking-tight block ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>Add Funds</span>
                <span className={`text-[10px] font-bold uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                }`}>Instant top-up via bot</span>
              </div>
            </div>
            <ExternalLink className={`w-5 h-5 transition-colors ${theme === 'dark' ? 'text-white/10 group-hover:text-white/40' : 'text-gray-200 group-hover:text-gray-400'}`} />
          </button>

          <button 
            onClick={() => handleTabChange('support')}
            className={`flex items-center justify-between w-full p-5 rounded-[24px] transition-all active:scale-[0.98] group border ${
              theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/10' : 'bg-white border-gray-100 hover:bg-gray-50 shadow-sm'
            }`}
          >
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                theme === 'dark' ? 'bg-purple-500/10 text-purple-500 group-hover:bg-purple-600 group-hover:text-white' : 'bg-purple-50 text-purple-600 group-hover:bg-purple-600 group-hover:text-white'
              }`}>
                <LifeBuoy className="w-5 h-5" />
              </div>
              <div className="text-left">
                <span className={`text-sm font-black uppercase tracking-tight block ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>Support Center</span>
                <span className={`text-[10px] font-bold uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                }`}>Get help from our team</span>
              </div>
            </div>
            <ExternalLink className={`w-5 h-5 transition-colors ${theme === 'dark' ? 'text-white/10 group-hover:text-white/40' : 'text-gray-200 group-hover:text-gray-400'}`} />
          </button>
        </div>
      </div>
    </div>
  );
};
