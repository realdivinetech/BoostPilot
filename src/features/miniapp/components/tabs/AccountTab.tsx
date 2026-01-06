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
  LifeBuoy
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
  getPrice: (amount: number, currency: string) => { amount: number; currency: string };
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
  AccountSkeleton: React.ComponentType<{ theme: 'dark' | 'light' }>;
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
  AccountSkeleton
}) => {
  if (loading) {
    return <AccountSkeleton theme={theme} />;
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
            <h2 className={`text-2xl font-black uppercase tracking-tight ${
              theme === 'dark' ? 'text-white' : 'text-gray-900'
            }`}>
              {user?.first_name ? `${user.first_name} ${user.last_name || ''}` : `@${user?.username || 'Pilot'}`}
            </h2>
            <div className="flex items-center justify-center gap-2">
              <Badge className={`border-none text-[9px] font-black uppercase tracking-widest px-3 py-1 ${
                theme === 'dark' ? 'bg-white/10 hover:bg-white/20 text-white/80' : 'bg-gray-100 hover:bg-gray-200 text-gray-500'
              }`}>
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
            const price = getPrice(user?.balance || 0, 'USD');
            return formatPrice(price.amount, price.currency, true);
          })()}</div>
          <p className="text-[9px] font-bold text-green-500/60 uppercase tracking-widest mt-1">Ready to boost</p>
        </div>
        
        <div className={`p-6 rounded-[32px] border backdrop-blur-md ${
          theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-sm'
        }`}>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 bg-purple-500/10 rounded-xl flex items-center justify-center">
              <ShoppingCart className="w-4 h-4 text-purple-400" />
            </div>
            <span className={`text-[10px] font-black uppercase tracking-widest ${
              theme === 'dark' ? 'text-white/20' : 'text-gray-400'
            }`}>Invested</span>
          </div>
          <div className={`text-2xl font-black ${
            theme === 'dark' ? 'text-white' : 'text-gray-900'
          }`}>{(() => {
            const price = getPrice(user?.spent_balance || 0, 'USD');
            return formatPrice(price.amount, price.currency, true);
          })()}</div>
          <p className={`text-[9px] font-bold uppercase tracking-widest mt-1 ${
            theme === 'dark' ? 'text-white/20' : 'text-gray-400'
          }`}>Lifetime value</p>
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
                  ${(referralStats?.totalEarnings || 0).toFixed(2)}
                </p>
                <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>Total Earned</p>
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
                <p className={`text-sm font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>Notifications</p>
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
                <p className={`text-sm font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>Language</p>
                <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>Interface language</p>
              </div>
              <select 
                value={selectedLanguage}
                onChange={(e) => {
                  setSelectedLanguage(e.target.value);
                  triggerHaptic('selection');
                }}
                className={`bg-transparent text-[10px] font-black uppercase tracking-widest border-none focus:ring-0 ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'}`}
              >
                <option value="English">English</option>
                <option value="Russian">Russian</option>
                <option value="Turkish">Turkish</option>
                <option value="Arabic">Arabic</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className={`text-sm font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>App Theme</p>
                <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>Light or Dark mode</p>
              </div>
              <button 
                onClick={toggleTheme}
                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${
                  theme === 'dark' ? 'bg-white/5 border-white/10 text-white hover:bg-white/10' : 'bg-gray-100 border-gray-200 text-gray-900 hover:bg-gray-200'
                }`}
              >
                {theme === 'dark' ? '🌙 Dark' : '☀️ Light'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Currency Selector */}
      <div className="space-y-4">
        <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 ${
          theme === 'dark' ? 'text-white/40' : 'text-gray-400'
        }`}>Display Currency</h3>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4">
          {allowedCurrencies.map(curr => (
            <button
              key={curr}
              onClick={() => handleCurrencyChange(curr)}
              disabled={isUpdatingCurrency}
              className={`flex-shrink-0 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border ${
                user?.currency === curr 
                  ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20' 
                  : theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'
                    : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
              }`}
            >
              {curr}
            </button>
          ))}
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
