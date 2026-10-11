'use client';

import React from 'react';
import Image from 'next/image';
import { 
  User as UserIcon, 
  Wallet, 
  Copy, 
  Plus, 
  ExternalLink, 
  LifeBuoy,
  Zap,
  RefreshCcw,
  Minus,
  ChevronLeft,
  ChevronDown,
  Sun,
  Moon,
  Layers,
  Bell,
  X
} from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { formatPrice } from '../../utils';
import { displayName } from '../../utils/display-name';
import { TonPaymentComponent } from '../TonPaymentComponent';
import { SolanaPaymentComponent } from '../SolanaPaymentComponent';
import { SignInMethods } from '../SignInMethods';
import { useModalDismiss } from '@/lib/shared/use-modal-dismiss';

interface AccountTabProps {
  theme: 'dark' | 'light';
  loading: boolean;
  user: any;
  referralStats: any;
  referralLink: string;
  referralLeaderboard: any[];
  referralConfig: any;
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
  getPrice: (amount: number, fromCurrency?: string, includeSpread?: boolean, allowUSDfallback?: boolean, targetCurrencyOverride?: string) => { amount: number; currency: string };
  fxRates?: any[];
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
  AccountSkeleton: React.ComponentType<{ theme: 'dark' | 'light' }>;
  paymentAmount: number;
  setPaymentAmount: (amount: number) => void;
  selectedGateway: string;
  setSelectedGateway: (gateway: string) => void;
  gateways?: any[];
  gatewaysConfig?: Record<string, any>;
  isCreatingInvoice: boolean;
  handleCreateInvoice: (amount?: number, currency?: string) => void;
  handleCheckPaymentStatus: (transactionId: string) => void;
  showAddFundsForm: boolean;
  setShowAddFundsForm: (show: boolean) => void;
  setShowBalanceMenu?: (show: boolean) => void;
  transactions: any[];
  setHistoryView: (view: 'orders' | 'transactions') => void;
  announcements?: any[];
  showAnnouncements?: boolean;
  setShowAnnouncements?: (show: boolean) => void;
  currencyError?: string | null;
  invoiceError?: string | null;
  refreshUser?: () => void | Promise<void>;
}

export const AccountTab: React.FC<AccountTabProps> = ({
  theme,
  loading,
  user,
  referralStats,
  referralLink,
  referralLeaderboard,
  referralConfig,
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
  fxRates = [],
  triggerHaptic,
  AccountSkeleton,
  paymentAmount,
  setPaymentAmount,
  selectedGateway,
  setSelectedGateway,
  gateways = [],
  gatewaysConfig = {},
  isCreatingInvoice,
  handleCreateInvoice,
  handleCheckPaymentStatus,
  showAddFundsForm,
  setShowAddFundsForm,
  setShowBalanceMenu,
  transactions = [],
  setHistoryView,
  announcements = [],
  showAnnouncements: showAnnouncementsProp = false,
  setShowAnnouncements: setShowAnnouncementsProp,
  currencyError,
  invoiceError,
  refreshUser
}) => {
  const [showAnnouncementsLocal, setShowAnnouncementsLocal] = React.useState(false);
  const showAnnouncements = setShowAnnouncementsProp ? showAnnouncementsProp : showAnnouncementsLocal;
  const setShowAnnouncements = setShowAnnouncementsProp ? setShowAnnouncementsProp : setShowAnnouncementsLocal;
  
  const [selectedAnnouncement, setSelectedAnnouncement] = React.useState<any>(null);
  const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = React.useState(false);
  const announcementModalRef = useModalDismiss<HTMLDivElement>(isAnnouncementModalOpen, () => setIsAnnouncementModalOpen(false));
  const [selectedDepositCurrency, setSelectedDepositCurrency] = React.useState<string>('USD');
  const [inputValue, setInputValue] = React.useState<string>(paymentAmount && paymentAmount > 0 ? paymentAmount.toString() : '');

  // Sync local input value with prop when prop changes from outside (e.g. initialization)
  const [prevAmountInput, setPrevAmountInput] = React.useState<[number | undefined, string]>([paymentAmount, inputValue]);
  if (prevAmountInput[0] !== paymentAmount || prevAmountInput[1] !== inputValue) {
    setPrevAmountInput([paymentAmount, inputValue]);
    const numericInput = inputValue === '' ? 0 : parseFloat(inputValue);
    if (paymentAmount !== undefined && paymentAmount !== numericInput) {
      setInputValue(paymentAmount > 0 ? paymentAmount.toString() : '');
    }
  }

  const _allowedCurrenciesMemo = React.useMemo(() => allowedCurrencies, [allowedCurrencies]);

  // Which currencies the selected gateway accepts.
  const gatewayCurrencies = React.useMemo(() => {
    if (!selectedGateway || !Array.isArray(gateways)) return null;
    const gateway = gateways.find(g => g && g.id === selectedGateway);
    if (!gateway) return null;
    const rawAllowed = gateway.allowed_currencies;
    return Array.isArray(rawAllowed) && rawAllowed.length > 0
      ? rawAllowed
      : (gateway.id === 'korapay' ? ['NGN', 'USD'] : ['USD', 'EUR', 'GBP', 'AUD', 'CAD']);
  }, [selectedGateway, gateways]);

  // Keep the selected currency inside the gateway's allow-list.
  if (gatewayCurrencies && !gatewayCurrencies.includes(selectedDepositCurrency)) {
    if (user?.currency && gatewayCurrencies.includes(user.currency)) {
      setSelectedDepositCurrency(user.currency);
    } else {
      setSelectedDepositCurrency(gatewayCurrencies[0]);
    }
  }

  const isRatesMissing = React.useMemo(() => {
    if (!user?.currency || user?.currency === 'USD') return false;
    return !Array.isArray(fxRates) || fxRates.length === 0;
  }, [user?.currency, fxRates]);

  const paymentAmountUSD = React.useMemo(() => {
    if (!user?.currency || user?.currency === 'USD') return Number(paymentAmount) || 0;
    if (isRatesMissing) return 0;
    const rates = Array.isArray(fxRates) ? fxRates : [];
    const rate = rates.find((r: any) => r && r.target_currency === user?.currency)?.rate || 1;
    if (!rate || rate <= 0) return Number(paymentAmount) || 0;
    return (Number(paymentAmount) || 0) / rate;
  }, [paymentAmount, user?.currency, fxRates, isRatesMissing]);

  // Initial payment amount setup - set to 0 by default instead of a fixed amount
  React.useEffect(() => {
    if (showAddFundsForm && (paymentAmount === undefined || paymentAmount === null)) {
      setPaymentAmount(0);
    }
  }, [showAddFundsForm, paymentAmount, setPaymentAmount]);

  const selectedGatewayLimits = React.useMemo(() => {
    if (!selectedGateway || !gatewaysConfig || !gatewaysConfig[selectedGateway]) return null;
    const config = gatewaysConfig[selectedGateway];
    if (!config.min_deposit && !config.max_deposit) return null;

    const limitCurrency = config.limit_currency || 'USD';
    let limitToUSDRate = 1;
    const rates = Array.isArray(fxRates) ? fxRates : [];
    if (limitCurrency !== 'USD') {
      limitToUSDRate = rates.find((r: any) => r && r.target_currency === limitCurrency)?.rate || 1;
    }

    // Min/Max in USD
    const minUSD = config.min_deposit ? config.min_deposit / limitToUSDRate : 0.1;
    const maxUSD = config.max_deposit ? config.max_deposit / limitToUSDRate : Infinity;

    // Convert to user's currency for display
    const userCurrency = user?.currency || 'USD';
    let usdToUserRate = 1;
    if (userCurrency !== 'USD') {
      usdToUserRate = rates.find((r: any) => r && r.target_currency === userCurrency)?.rate || 1;
    }

    return {
      min: minUSD * usdToUserRate,
      max: maxUSD * usdToUserRate,
      minUSD,
      maxUSD,
      currency: userCurrency
    };
  }, [selectedGateway, gatewaysConfig, fxRates, user?.currency]);

  if (loading) {
    return <AccountSkeleton theme={theme} />;
  }

  if (showAnnouncements) {
    return (
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
        <div className="flex items-center gap-4 px-1">
          <button 
            type="button"
            aria-label="Back to announcements"
            onClick={() => {
              setShowAnnouncements(false);
              triggerHaptic('light');
            }}
            className="p-3 rounded-2xl transition-all bg-card text-foreground hover:bg-accent border border-border shadow-sm"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h2 className="text-lg font-black uppercase tracking-tight text-foreground">Announcements</h2>
            <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Latest news & updates</p>
          </div>
        </div>

        <div className="space-y-4">
          {announcements.length === 0 ? (
            <div className="p-10 text-center rounded-xl border border-dashed bg-muted/30 border-border">
              <p className={`text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>No announcements yet</p>
            </div>
          ) : (
            announcements.filter(ann => ann && ann.is_active !== false).map((ann, idx) => (
              <div 
                key={ann.id || `ann-${idx}`} 
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  e.currentTarget.click();
                }}
                onClick={() => {
                  setSelectedAnnouncement(ann);
                  setIsAnnouncementModalOpen(true);
                  triggerHaptic('selection');
                }}
                className={`p-5 rounded-2xl border transition-all cursor-pointer active:scale-[0.98] group ${
                  ann.type === 'promotion' ? 'bg-blue-600/10 border-blue-500/20' : 
                  ann.type === 'warning' ? 'bg-amber-500/10 border-amber-500/20' :
                  'bg-card border-border shadow-sm hover:shadow-md'
                }`}
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full ${
                      ann.type === 'promotion' ? 'bg-blue-500' : 
                      ann.type === 'warning' ? 'bg-amber-500' :
                      theme === 'dark' ? 'bg-white/40' : 'bg-blue-500/40'
                    }`} />
                    <span className={`text-[9px] font-black uppercase tracking-widest ${
                      theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                    }`}>
                      {ann.type === 'promotion' ? 'Promotion' : 
                       ann.type === 'warning' ? 'Important Update' : 'Announcement'}
                    </span>
                  </div>
                  <span className={`text-[8px] font-black uppercase tracking-widest ${
                        theme === 'dark' ? 'text-white/30' : 'text-gray-400'
                      }`}>
                        {ann.created_at ? new Date(ann.created_at).toLocaleDateString() : 'Recent'}
                      </span>
                </div>
                <h3 className={`text-sm font-black uppercase tracking-tight mb-2 group-hover:text-primary transition-colors ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>
                  {ann.title}
                </h3>
                <p className={`text-[10px] leading-relaxed ${
                  theme === 'dark' ? 'text-white/60' : 'text-gray-500'
                }`}>
                  {ann.content}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Modal inside the Announcements view too */}
        {isAnnouncementModalOpen && selectedAnnouncement && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-300">
            <div 
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setIsAnnouncementModalOpen(false)}
            />
            <div ref={announcementModalRef} className={`relative w-full max-w-lg overflow-hidden rounded-[2.5rem] border shadow-2xl animate-in slide-in-from-bottom-10 duration-500 ${
              theme === 'dark' ? 'bg-[#0A0B14] border-white/10' : 'bg-white border-gray-100'
            }`}>
              <div className="p-8 space-y-6">
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${
                        selectedAnnouncement.type === 'promotion' ? 'bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.5)]' : 
                        selectedAnnouncement.type === 'warning' ? 'bg-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.5)]' :
                        theme === 'dark' ? 'bg-white/40' : 'bg-blue-500/40'
                      }`} />
                      <span className={`text-[10px] font-black uppercase tracking-[0.3em] ${
                        theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                      }`}>
                        {selectedAnnouncement.type === 'promotion' ? 'Promotion' : 
                         selectedAnnouncement.type === 'warning' ? 'Important Update' : 'Announcement'}
                      </span>
                    </div>
                    <h3 className={`text-2xl font-black uppercase tracking-tight leading-tight ${
                      theme === 'dark' ? 'text-white' : 'text-gray-900'
                    }`}>
                      {selectedAnnouncement.title}
                    </h3>
                  </div>
                  <button 
                    type="button"
                    aria-label="Close announcement"
                    onClick={() => setIsAnnouncementModalOpen(false)}
                    className={`relative p-2 rounded-full transition-all active:scale-90 before:absolute before:-inset-2 before:content-[''] ${
                      theme === 'dark' ? 'hover:bg-white/5 text-white/40' : 'hover:bg-gray-100 text-gray-400'
                    }`}
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className={`text-[13px] leading-relaxed font-medium space-y-4 max-h-[60vh] overflow-y-auto pr-2 no-scrollbar ${
                  theme === 'dark' ? 'text-white/70' : 'text-gray-600'
                }`}>
                  {selectedAnnouncement.content?.split('\n').map((para: string, i: number) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>

                <div className={`pt-4 border-t flex justify-between items-center ${
                  theme === 'dark' ? 'border-white/5' : 'border-gray-100'
                }`}>
                  <span className={`text-[9px] font-black uppercase tracking-widest ${
                    theme === 'dark' ? 'text-white/30' : 'text-gray-400'
                  }`}>
                    Posted {selectedAnnouncement.created_at ? new Date(selectedAnnouncement.created_at).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    }) : 'Recently'}
                  </span>
                  <button 
                    onClick={() => setIsAnnouncementModalOpen(false)}
                    className="px-6 py-3 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all shadow-lg shadow-blue-600/20"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (showAddFundsForm) {
    return (
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
        <div className="flex items-center gap-4 px-1">
          <button 
            type="button"
            aria-label="Back to account"
            onClick={() => {
              setShowAddFundsForm(false);
              triggerHaptic('light');
            }}
            className="p-3 rounded-2xl transition-all bg-card text-foreground hover:bg-accent border border-border shadow-sm"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h2 className="text-lg font-black uppercase tracking-tight text-foreground">Add Funds</h2>
            <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Top up your balance</p>
          </div>
        </div>

        {/* Current Balance Card */}
        <div className="p-6 rounded-2xl border relative overflow-hidden bg-card border-border shadow-xl shadow-blue-900/5">
          <div className="relative z-10">
            <p className={`text-[9px] font-black uppercase tracking-[0.3em] mb-2 ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Current Balance</p>
            <div className="text-3xl font-black text-foreground">
            {(() => {
              const bal = Number(user?.balance) || 0;
              const price = getPrice ? getPrice(bal, 'USD', false) : { amount: bal, currency: 'USD' };
              return formatPrice(price.amount, price.currency, true);
            })()}
          </div>
          </div>
          <div className="absolute top-0 right-0 p-6 opacity-10">
            <Wallet className="w-16 h-16 text-primary" />
          </div>
        </div>

        {/* Gateway Selection */}
        <div className="space-y-4">
          <label className={`text-[9px] font-black uppercase tracking-widest px-1 ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Select Payment Gateway</label>
          <div className="space-y-3">
            {/* Virtual TON Gateway Option */}
            <div className="space-y-3">
              <button
                onClick={() => {
                  setSelectedGateway('ton');
                  triggerHaptic('selection');
                }}
                className={`w-full p-4 rounded-xl border transition-all flex items-center justify-between group ${
                  selectedGateway === 'ton'
                    ? theme === 'dark' ? 'bg-blue-600/30 border-blue-500/50 text-blue-100' : 'bg-blue-50 border-blue-300 text-blue-900'
                    : theme === 'dark' ? 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                }`}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                    selectedGateway === 'ton' 
                      ? theme === 'dark' ? 'bg-blue-500/40' : 'bg-blue-200'
                      : theme === 'dark' ? 'bg-white/10' : 'bg-gray-200'
                  }`}>
                    <Wallet className={`w-4 h-4 ${
                      selectedGateway === 'ton' 
                        ? theme === 'dark' ? 'text-blue-200' : 'text-blue-600'
                        : theme === 'dark' ? 'text-blue-400' : 'text-blue-500'
                    }`} />
                  </div>
                  <div className="text-left min-w-0">
                    <span className="text-xs font-black uppercase tracking-tight block truncate">GRAM / USDT Direct Payment</span>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[8px] font-black uppercase tracking-widest opacity-75 block">TON network • 0% fee</span>
                      <p className={`text-[9px] font-medium mt-1 leading-tight ${selectedGateway === 'ton' ? 'opacity-90' : 'opacity-60'}`}>
                        Instant payments in GRAM or USDT (on TON) via your wallet. No extra fees.
                      </p>
                    </div>
                  </div>
                </div>
                
                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ml-2 transition-colors ${
                  selectedGateway === 'ton' 
                    ? theme === 'dark' ? 'border-blue-300 bg-blue-600' : 'border-blue-600 bg-blue-500'
                    : theme === 'dark' ? 'border-white/30' : 'border-gray-400'
                }`}>
                  {selectedGateway === 'ton' && <div className={`w-1.5 h-1.5 rounded-full bg-white`} />}
                </div>
              </button>

              <button
                onClick={() => {
                  setSelectedGateway('solana');
                  triggerHaptic('selection');
                }}
                className={`w-full p-4 rounded-xl border transition-all flex items-center justify-between group ${
                  selectedGateway === 'solana'
                    ? theme === 'dark' ? 'bg-purple-600/30 border-purple-500/50 text-purple-100' : 'bg-purple-50 border-purple-300 text-purple-900'
                    : theme === 'dark' ? 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                }`}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                    selectedGateway === 'solana' 
                      ? theme === 'dark' ? 'bg-purple-500/40' : 'bg-purple-200'
                      : theme === 'dark' ? 'bg-white/10' : 'bg-gray-200'
                  }`}>
                    <Wallet className={`w-4 h-4 ${
                      selectedGateway === 'solana' 
                        ? theme === 'dark' ? 'text-purple-200' : 'text-purple-600'
                        : theme === 'dark' ? 'text-purple-400' : 'text-purple-500'
                    }`} />
                  </div>
                  <div className="text-left min-w-0">
                    <span className="text-xs font-black uppercase tracking-tight block truncate">Solana Direct Payment</span>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[8px] font-black uppercase tracking-widest opacity-75 block">SOL • 0% fee</span>
                      <p className={`text-[9px] font-medium mt-1 leading-tight ${selectedGateway === 'solana' ? 'opacity-90' : 'opacity-60'}`}>
                        Fast crypto payments via Solana. Low network fees.
                      </p>
                    </div>
                  </div>
                </div>
                
                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ml-2 transition-colors ${
                  selectedGateway === 'solana' 
                    ? theme === 'dark' ? 'border-purple-300 bg-purple-600' : 'border-purple-600 bg-purple-500'
                    : theme === 'dark' ? 'border-white/30' : 'border-gray-400'
                }`}>
                  {selectedGateway === 'solana' && <div className={`w-1.5 h-1.5 rounded-full bg-white`} />}
                </div>
              </button>
            </div>

            {Array.isArray(gateways) && gateways.length > 0 ? (
              gateways.filter(g => g && g.id).map(gateway => {
                const isSelected = selectedGateway === gateway.id;
                const rawAllowed = gateway.allowed_currencies;
                const allowedCurrencies = Array.isArray(rawAllowed) && rawAllowed.length > 0 
                  ? rawAllowed 
                  : (gateway.id === 'korapay' ? ['NGN', 'USD'] : [
                    'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'NGN', 'KES', 'GHS', 'UGX', 'TZS', 'CHF', 'JPY', 'CNY', 'INR', 'MXN', 'BRL', 'SGD', 'HKD', 'ZAR', 'PKR', 'BDT', 'RUB', 'TRY', 'EGP', 'MYR', 'IDR'
                  ]);
                const config = gatewaysConfig?.[gateway.id];
                
                return (
                  <div key={gateway.id} className="space-y-3">
                    <button
                      onClick={() => {
                        setSelectedGateway(gateway.id);
                        triggerHaptic('selection');
                      }}
                      className={`w-full p-4 rounded-xl border transition-all flex items-center justify-between group ${
                        isSelected
                          ? theme === 'dark' ? 'bg-blue-600/30 border-blue-500/50 text-blue-100' : 'bg-blue-50 border-blue-300 text-blue-900'
                          : theme === 'dark' ? 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                          isSelected 
                            ? theme === 'dark' ? 'bg-blue-500/40' : 'bg-blue-200'
                            : theme === 'dark' ? 'bg-white/10' : 'bg-gray-200'
                        }`}>
                          <Zap className={`w-4 h-4 ${
                            isSelected 
                              ? theme === 'dark' ? 'text-blue-200' : 'text-blue-600'
                              : theme === 'dark' ? 'text-blue-400' : 'text-blue-500'
                          }`} />
                        </div>
                        <div className="text-left min-w-0">
                          <span className="text-xs font-black uppercase tracking-tight block truncate">{gateway.display_name || gateway.name}</span>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[8px] font-black uppercase tracking-widest opacity-75 block">{allowedCurrencies.join(', ')} • {gateway.fee_percentage || gateway.markup_pct || 0}% fee</span>
                            {gateway.description && (
                              <p className={`text-[9px] font-medium mt-1 leading-tight ${isSelected ? 'opacity-90' : 'opacity-60'}`}>
                                {gateway.description}
                              </p>
                            )}
                            {config && (config.min_deposit || config.max_deposit) && (
                              <span className={`text-[10px] font-bold uppercase tracking-widest ${isSelected ? 'opacity-100' : 'opacity-60'}`}>
                                Limits: {config.min_deposit ? `${config.min_deposit} ${config.limit_currency || 'USD'}` : 'Any'} - {config.max_deposit ? `${config.max_deposit} ${config.limit_currency || 'USD'}` : 'Any'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      {/* Markup Fee Display */}
                      {paymentAmount > 0 && (
                        <div className={`text-right shrink-0 ml-2 px-3 py-1.5 rounded-lg ${
                          isSelected
                            ? theme === 'dark' ? 'bg-blue-500/30' : 'bg-blue-100'
                            : theme === 'dark' ? 'bg-white/10' : 'bg-gray-100'
                        }`}>
                          <span className="text-[8px] font-black uppercase tracking-widest opacity-75 block">Fee</span>
                          <span className="text-xs font-black">
                            +{formatPrice(paymentAmount * (Number(gateway.fee_percentage || gateway.markup_pct) || 0) / 100, user?.currency || 'USD', true)}
                          </span>
                        </div>
                      )}
                      
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ml-2 transition-colors ${
                        isSelected 
                          ? theme === 'dark' ? 'border-blue-300 bg-blue-600' : 'border-blue-600 bg-blue-500'
                          : theme === 'dark' ? 'border-white/30' : 'border-gray-400'
                      }`}>
                        {isSelected && <div className={`w-1.5 h-1.5 rounded-full ${theme === 'dark' ? 'bg-white' : 'bg-white'}`} />}
                      </div>
                    </button>

                    {/* Deposit Currency Selection (only show if gateway selected and multiple currencies) */}
                    {isSelected && (
                      <div className="ml-1 space-y-2">
                        <label className={`text-[8px] font-black uppercase tracking-widest px-1 ${theme === 'dark' ? 'text-white/50' : 'text-gray-400'}`}>Deposit Currency</label>
                        <div className="flex gap-2 flex-wrap">
                          {allowedCurrencies.map((currency: string) => (
                            <button
                              key={currency}
                              onClick={() => {
                                setSelectedDepositCurrency(currency);
                                triggerHaptic('selection');
                              }}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all border ${
                                selectedDepositCurrency === currency
                                  ? theme === 'dark' ? 'bg-emerald-500/30 border-emerald-500/50 text-emerald-100' : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                  : theme === 'dark' ? 'bg-white/5 border-white/10 text-white/40 hover:bg-white/10' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                              }`}
                            >
                              {currency}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-600 text-[11px] font-black uppercase tracking-widest">
                ⚠️ No payment gateways available
              </div>
            )}
          </div>
        </div>

        {/* Amount Input */}
        <div className="space-y-4">
          <label htmlFor="deposit-amount" className={`text-[9px] font-black uppercase tracking-widest px-1 ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Enter Amount to Deposit</label>
          {isRatesMissing && (
            <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-amber-500/5 border-amber-500/20' : 'bg-amber-50/50 border-amber-100'}`}>
              <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest text-center">
                ⚠️ Currency rates are currently unavailable. Prices will be shown in USD.
              </p>
            </div>
          )}
          
          <div className="relative">
            <span className="absolute left-5 top-1/2 -translate-y-1/2 text-[9px] font-black text-primary">
              {user?.currency || 'USD'}
            </span>
            <input 
              id="deposit-amount"
              type="number"
              value={inputValue}
              onChange={(e) => {
                const valStr = e.target.value;
                setInputValue(valStr);
                
                const numericVal = valStr === '' ? 0 : parseFloat(valStr);
                if (!isNaN(numericVal)) {
                  setPaymentAmount(numericVal);
                }
              }}
              onBlur={() => {
                // Ensure we have a valid number on blur
                if (inputValue === '' || isNaN(parseFloat(inputValue))) {
                  setPaymentAmount(0);
                }
              }}
              placeholder={`Amount in ${user?.currency || 'USD'}...`}
              className={`w-full pl-16 pr-6 py-4 rounded-2xl text-base font-black focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all bg-muted/50 border border-border text-foreground placeholder:text-muted-foreground`}
            />
          </div>
        </div>

        {/* TON Direct Payment Option */}
        {selectedGateway === 'ton' && (
          <TonPaymentComponent
            theme={theme}
            paymentAmount={paymentAmountUSD || 0}
            onPaymentSuccess={(_amountUsd) => {
              triggerHaptic('success');
              // Refresh user balance and transactions
              handleAddFunds();
              setTimeout(() => setShowAddFundsForm(false), 2000);
            }}
            onPaymentError={(error) => {
              console.error('TON payment error:', error);
            }}
            triggerHaptic={triggerHaptic}
          />
        )}

        {/* Solana Direct Payment Option */}
        {selectedGateway === 'solana' && (
          <SolanaPaymentComponent
            theme={theme}
            paymentAmount={paymentAmountUSD || 0}
            onPaymentSuccess={(_amountUsd) => {
              triggerHaptic('success');
              // Refresh user balance and transactions
              handleAddFunds();
              setTimeout(() => setShowAddFundsForm(false), 2000);
            }}
            onPaymentError={(error) => {
              console.error('Solana payment error:', error);
            }}
            triggerHaptic={triggerHaptic}
          />
        )}

        <div className="pt-4 space-y-4">
          {/* Payment Summary */}
          {paymentAmount > 0 && selectedGateway && (
            <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-blue-500/5 border-blue-500/20' : 'bg-blue-50/50 border-blue-100'} space-y-3`}>
              <div className="flex justify-between items-center">
                <span className={`text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>Base Amount</span>
                <span className="text-xs font-black text-foreground">
                  {selectedDepositCurrency === 'USD' 
                    ? formatPrice(paymentAmountUSD, 'USD', true)
                    : formatPrice(getPrice ? getPrice(paymentAmountUSD, 'USD', false, false, selectedDepositCurrency).amount : paymentAmountUSD, selectedDepositCurrency, true)
                  }
                </span>
              </div>
              
              {(() => {
                const _rates = Array.isArray(fxRates) ? fxRates : [];
                const gateway = Array.isArray(gateways) ? gateways.find(g => g && g.id === selectedGateway) : null;
                if (!gateway) return null;
                const markupPct = Number(gateway.markup_pct) || 0;
                const markupUSD = (paymentAmountUSD * markupPct / 100);
                const totalUSD = paymentAmountUSD + markupUSD;
                const totalConverted = getPrice ? getPrice(totalUSD, 'USD', false, false, selectedDepositCurrency) : { amount: totalUSD, currency: selectedDepositCurrency };
                const markupConverted = getPrice ? getPrice(markupUSD, 'USD', false, false, selectedDepositCurrency) : { amount: markupUSD, currency: selectedDepositCurrency };
                
                return (
                  <>
                    <div className="flex justify-between items-center">
                      <span className={`text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>Gateway Fee ({markupPct}%)</span>
                      <span className="text-xs font-black text-foreground">
                        +{selectedDepositCurrency === 'USD'
                          ? formatPrice(markupUSD, 'USD', true)
                          : formatPrice(markupConverted.amount, markupConverted.currency, true)
                        }
                      </span>
                    </div>
                    <div className="h-px bg-border/50" />
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black uppercase tracking-widest text-primary">Total to Pay</span>
                      <div className="text-right">
                        <div className="text-sm font-black text-foreground">
                          {formatPrice(totalConverted.amount, totalConverted.currency, true)}
                        </div>
                        {selectedDepositCurrency !== 'USD' && (
                          <div className="text-[10px] font-black text-muted-foreground opacity-60">
                            ≈ {formatPrice(totalUSD, 'USD', true)}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {/* Only show error if no gateway is available */}
          {gateways && gateways.length === 0 && (
            <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-600 text-[11px] font-black uppercase tracking-widest">
              ⚠️ No payment gateway available. Please try again later.
            </div>
          )}

          {invoiceError && (
            <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-red-500/5 border-red-500/20' : 'bg-red-50/50 border-red-100'}`}>
              <p className="text-[10px] font-black text-red-500 uppercase tracking-widest text-center">{invoiceError}</p>
            </div>
          )}

          {selectedGatewayLimits && paymentAmount > 0 && (paymentAmount < selectedGatewayLimits.min - 0.0001 || paymentAmount > selectedGatewayLimits.max + 0.0001) && (
            <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-amber-500/5 border-amber-500/20' : 'bg-amber-50/50 border-amber-100'}`}>
              <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest text-center">
                Amount must be between {formatPrice(selectedGatewayLimits.min, selectedGatewayLimits.currency, false)} and {formatPrice(selectedGatewayLimits.max, selectedGatewayLimits.currency, false)} for this gateway
              </p>
            </div>
          )}

          {!['ton', 'solana'].includes(selectedGateway) && (
            <button 
              onClick={() => {
                const result = getPrice ? getPrice(paymentAmount, user?.currency || 'USD', false, false, selectedDepositCurrency) : { amount: paymentAmount, currency: selectedDepositCurrency };
                const depositAmount = result?.amount ?? paymentAmount;
                handleCreateInvoice(depositAmount, selectedDepositCurrency);
              }}
              disabled={
                isCreatingInvoice || 
                paymentAmountUSD < 0.1 || 
                !selectedGateway || 
                Boolean(selectedGatewayLimits && (paymentAmount < selectedGatewayLimits.min - 0.0001 || paymentAmount > selectedGatewayLimits.max + 0.0001))
              }
              className="w-full py-5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black uppercase tracking-[0.3em] rounded-2xl shadow-2xl shadow-blue-600/30 border border-white/10 active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:grayscale"
            >
              {isCreatingInvoice ? (
                <>
                  <RefreshCcw className="w-4 h-4 animate-spin" />
                  <span className="text-xs">INITIALIZING...</span>
                </>
              ) : (
                <>
                  <ExternalLink className="w-4 h-4" />
                  <span className="text-xs">PROCEED TO PAYMENT</span>
                </>
              )}
            </button>
          )}
          {!['ton', 'solana'].includes(selectedGateway) && (
             <p className={`text-[8px] font-black uppercase tracking-[0.2em] opacity-60 text-center`}>
               You will be redirected to the secure payment portal
             </p>
           )}
        </div>

        {/* Transaction History */}
        <div className="space-y-4">
          <div className="flex justify-between items-center px-4">
            <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Recent Transactions</h3>
            <button 
              onClick={() => {
                setHistoryView('transactions');
                handleTabChange('orders');
              }}
              className="text-[9px] font-black text-primary uppercase tracking-widest hover:underline"
            >
              View All
            </button>
          </div>
          <div className="space-y-3">
            {(!Array.isArray(transactions) || transactions.length === 0) ? (
              <div className="p-10 text-center rounded-xl border border-dashed bg-muted/30 border-border">
                <p className={`text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>No recent transactions</p>
              </div>
            ) : (
              transactions.filter(t => t && t.id).slice(0, 5).map(tx => (
                <div key={tx.id} className="p-4 rounded-xl border flex items-center justify-between bg-card border-border shadow-sm">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                      tx.status === 'success' ? 'bg-green-500/10 text-green-500' : 
                      tx.status === 'pending' ? 'bg-amber-500/10 text-amber-500' : 'bg-red-500/10 text-red-500'
                    }`}>
                      {tx.type === 'add_fund' ? <Plus className="w-5 h-5" /> : 
                       tx.type === 'refund' ? <Plus className="w-5 h-5" /> : <Minus className="w-5 h-5" />}
                    </div>
                    <div>
                      <span className="text-xs font-black uppercase tracking-tight block text-foreground">
                        {tx.type === 'add_fund' ? `Deposit via ${tx.metadata?.gateway || 'Heleket'}` : 
                         tx.type === 'order_charge' ? 'Service Payment' :
                         tx.type === 'refund' ? 'Refund Credited' : 
                         tx.type === 'adjustment' ? 'Balance Adjustment' : (tx.type || '').replace('_', ' ')}
                      </span>
                      <span className={`text-[9px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>
                        {tx.created_at ? new Date(tx.created_at).toLocaleDateString() : 'Recent'}
                      </span>
                    </div>
                  </div>
                  <div className="text-right flex flex-col items-end">
                    <span className={`text-sm font-black block ${
                      (tx.amount > 0 || (tx.type === 'adjustment' && tx.metadata?.adjustment_type === 'credit') || tx.type === 'add_fund' || tx.type === 'refund' || tx.type === 'reward') ? 'text-green-500' : 'text-red-500'
                    }`}>
                      {(tx.amount > 0 || (tx.type === 'adjustment' && tx.metadata?.adjustment_type === 'credit') || tx.type === 'add_fund' || tx.type === 'refund' || tx.type === 'reward') ? '+' : '-'}{(() => {
                        const price = getPrice ? getPrice(Math.abs(tx.amount || 0), tx.currency || 'USD', false) : { amount: Math.abs(tx.amount || 0), currency: tx.currency || 'USD' };
                        return formatPrice(price.amount, price.currency, true);
                      })()}
                    </span>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-[8px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>{tx.status}</span>
                      {tx.status === 'pending' && tx.type === 'add_fund' && (
                         <button 
                           onClick={() => {
                             handleCheckPaymentStatus(tx.id);
                             triggerHaptic('light');
                           }}
                           className="flex items-center gap-1 px-2 py-0.5 rounded-2xl bg-primary/10 text-[10px] font-semibold text-primary hover:bg-primary/20 transition-colors"
                         >
                          <RefreshCcw className="w-2 h-2" />
                          VERIFY
                        </button>
                      )}
                    </div>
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
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
      {/* Profile Header */}
      <div className="flex items-center gap-5 p-2">
        <div className="relative">
          {user?.photo_url ? (
            <div className="relative w-20 h-20">
              <Image 
                src={user?.photo_url} 
                alt="Profile" 
                fill
                className="rounded-full border-4 border-background object-cover shadow-xl" 
              />
              <div className="absolute bottom-1 right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-background shadow-sm"></div>
            </div>
          ) : (
            <div className="relative w-20 h-20 rounded-full bg-muted border-4 border-background flex items-center justify-center shadow-xl">
              <UserIcon className="w-10 h-10 text-primary" />
              <div className="absolute bottom-1 right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-background shadow-sm"></div>
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-2xl font-black text-foreground leading-tight mb-2">
            {user?.first_name
              ? `${user.first_name} ${user?.last_name || ''}`.trim()
              : displayName(user)}
          </h2>
          <div className="flex justify-center sm:justify-start">
            <div className="px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 flex items-center gap-2 shadow-sm transition-all hover:bg-primary/20">
              <div className="relative flex h-2 w-2 flex-shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-primary leading-none">Verified Pilot</span>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards - Refactored for better NGN support */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div 
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            e.currentTarget.click();
          }}
          onClick={() => {
            if (setShowBalanceMenu) {
              setShowBalanceMenu(true);
              triggerHaptic('medium');
            }
          }}
          className="p-6 rounded-2xl border bg-card border-border shadow-sm hover:shadow-md transition-all group relative overflow-hidden cursor-pointer active:scale-[0.98]"
        >
          {/* Background decoration */}
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 blur-2xl rounded-full -translate-y-1/2 translate-x-1/2" />
          
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-blue-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Wallet className="w-5 h-5 text-blue-500" />
              </div>
              <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Available Balance</span>
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                handleAddFunds();
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 text-[10px] font-black uppercase tracking-widest text-white hover:bg-blue-700 transition-all active:scale-95 shadow-lg shadow-blue-600/20"
            >
              Top Up
            </button>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-black text-foreground break-all leading-tight">
              {(() => {
                const bal = Number(user?.balance) || 0;
                const price = getPrice ? getPrice(bal, 'USD', false) : { amount: bal, currency: 'USD' };
                return formatPrice(price.amount, price.currency, true);
              })()}
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              <span className="text-[9px] font-bold text-green-500 uppercase tracking-widest">Ready to use</span>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-2xl border bg-card border-border shadow-sm hover:shadow-md transition-all group relative overflow-hidden">
          {/* Background decoration */}
          <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 blur-2xl rounded-full -translate-y-1/2 translate-x-1/2" />

          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-2xl bg-purple-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Layers className="w-5 h-5 text-purple-400" />
            </div>
            <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Total Invested</span>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-black text-foreground break-all leading-tight">
              {(() => {
                const amount = user?.total_spent_usd ?? user?.spent_balance ?? 0;
                const price = getPrice ? getPrice(amount, 'USD', false) : { amount, currency: 'USD' };
                return formatPrice(price.amount, price.currency, true);
              })()}
            </div>
            <div className="flex items-center gap-1.5">
              <span className={`text-[9px] font-bold ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'} uppercase tracking-widest`}>Lifetime Value</span>
            </div>
          </div>
        </div>
      </div>

      {/* App News & Announcements */}
      <div 
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          e.currentTarget.click();
        }}
        onClick={() => {
          setShowAnnouncements(true);
          triggerHaptic('medium');
        }}
        className="p-6 rounded-2xl border bg-card border-border shadow-sm hover:shadow-md transition-all group relative overflow-hidden cursor-pointer active:scale-[0.98]"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Bell className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Latest Updates</span>
              <h3 className="text-sm font-black text-foreground uppercase tracking-tight">Announcements</h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {announcements.filter(ann => ann && ann.is_active !== false).length > 0 && (
              <Badge className="bg-blue-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full animate-pulse">
                NEW
              </Badge>
            )}
            <ChevronLeft className="w-5 h-5 text-muted-foreground rotate-180" />
          </div>
        </div>
      </div>

      {/* Profile Details */}
      <div className="p-6 rounded-xl border bg-card border-border shadow-sm">
        <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] mb-4 ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Profile Information</h3>
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <span className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Username</span>
            <span className="text-sm font-black text-foreground">@{user?.username || 'N/A'}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Telegram ID</span>
            <span className="text-sm font-black text-foreground">{user?.telegram_id || 'N/A'}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Email</span>
            <span className="text-sm font-black text-foreground">{user?.email || 'Not Linked'}</span>
          </div>
        </div>
      </div>

      {/* Sign-in Methods */}
      <SignInMethods theme={theme} user={user} triggerHaptic={triggerHaptic} refreshUser={refreshUser} />

      {/* Referral System */}
      <div className="space-y-4">
        <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 ${
          theme === 'dark' ? 'text-white/60' : 'text-gray-400'
        }`}>Referral Program</h3>
        
        <div className={`p-6 rounded-2xl border bg-gradient-to-br transition-all duration-500 ${
          theme === 'dark' 
            ? 'from-blue-600/20 via-indigo-600/10 to-transparent border-blue-500/20' 
            : 'from-blue-50 to-indigo-50 border-blue-100 shadow-sm'
        }`}>
          <div className="space-y-6">
            <div className="flex justify-center items-center py-2">
              <div className="space-y-1 text-center group">
                <div className="relative inline-block">
                  <p className={`text-4xl font-black transition-transform group-hover:scale-110 duration-500 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                    {referralStats?.totalReferrals || 0}
                  </p>
                  <div className="absolute -top-1 -right-4 w-2 h-2 rounded-full bg-blue-500 animate-ping" />
                </div>
                <p className={`text-[10px] font-black uppercase tracking-[0.2em] ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Total Referrals</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className={`text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Your Invite Link</p>
                <span className="text-[8px] font-bold text-blue-500 uppercase tracking-tighter animate-pulse">Earn {referralConfig?.commission_pct || 10}% Commission</span>
              </div>
              <div className={`flex items-center gap-2 p-4 rounded-2xl border transition-all ${
                theme === 'dark' ? 'bg-black/40 border-white/5 hover:border-white/10' : 'bg-white border-gray-100 shadow-inner'
              }`}>
                <span className={`text-[10px] font-bold flex-1 min-w-0 break-all ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'}`}>
                  {referralLink || 'Generating link...'}
                </span>
                <button 
                  type="button"
                  aria-label="Copy invite link"
                  onClick={() => {
                    if (referralLink) {
                      navigator.clipboard.writeText(referralLink);
                      triggerHaptic('success');
                    }
                  }}
                  className={`relative p-2.5 rounded-xl transition-all active:scale-90 before:absolute before:-inset-1.5 before:content-[''] ${
                    theme === 'dark' 
                      ? 'bg-blue-500/10 hover:bg-blue-500/20 text-blue-400' 
                      : 'bg-blue-50 hover:bg-blue-100 text-blue-600'
                  }`}
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>

            {referralLeaderboard && referralLeaderboard.length > 0 && (
              <div className="space-y-4 pt-2">
                <div className="flex items-center gap-2">
                  <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-blue-500/20 to-transparent" />
                  <p className={`text-[10px] font-black uppercase tracking-widest whitespace-nowrap ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Top Referrers</p>
                  <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-blue-500/20 to-transparent" />
                </div>
                <div className="space-y-3">
                  {Array.isArray(referralLeaderboard) && referralLeaderboard.filter(r => r && r.user_id).slice(0, 3).map((ref, idx) => (
                    <div key={ref.user_id} className={`flex items-center justify-between p-3 rounded-xl transition-all ${
                      theme === 'dark' ? 'bg-white/[0.02] hover:bg-white/[0.05]' : 'bg-white/50 hover:bg-white shadow-sm'
                    }`}>
                      <div className="flex items-center gap-3">
                        <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black ${
                          idx === 0 ? 'bg-yellow-500/20 text-yellow-500' :
                          idx === 1 ? 'bg-slate-400/20 text-slate-400' :
                          'bg-amber-700/20 text-amber-700'
                        }`}>
                          {idx + 1}
                        </div>
                        <span className={`text-xs font-bold ${theme === 'dark' ? 'text-white/80' : 'text-gray-700'}`}>{ref.first_name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-black ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'}`}>{ref.referral_count}</span>
                        <span className={`text-[8px] font-bold uppercase ${theme === 'dark' ? 'text-white/40' : 'text-muted-foreground/60'}`}>Refs</span>
                      </div>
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
          theme === 'dark' ? 'text-white/60' : 'text-gray-400'
        }`}>Settings</h3>
        
        <div className={`p-6 rounded-2xl border transition-all duration-500 ${
          theme === 'dark' ? 'bg-white/[0.03] border-white/10' : 'bg-white border-gray-100 shadow-sm'
        }`}>
          <div className="space-y-6">
            <div className="flex items-center justify-between group">
              <div className="space-y-1">
                <p className={`text-[10px] font-black uppercase tracking-tight transition-colors ${theme === 'dark' ? 'text-white group-hover:text-blue-400' : 'text-gray-900 group-hover:text-blue-600'}`}>Notifications</p>
                <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Order updates & News</p>
              </div>
              <button 
                type="button"
                role="switch"
                aria-checked={notificationsEnabled}
                aria-label="Notifications"
                onClick={() => {
                  setNotificationsEnabled(!notificationsEnabled);
                  triggerHaptic('selection');
                }}
                className={`w-11 h-6 rounded-full transition-all relative ${
                  notificationsEnabled ? 'bg-blue-600' : theme === 'dark' ? 'bg-white/10' : 'bg-gray-200'
                }`}
              >
                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all duration-300 ${
                  notificationsEnabled ? 'left-6' : 'left-1'
                }`}></div>
              </button>
            </div>

            <div className="flex items-center justify-between group">
              <div className="space-y-1">
                <p className={`text-[10px] font-black uppercase tracking-tight transition-colors ${theme === 'dark' ? 'text-white group-hover:text-blue-400' : 'text-gray-900 group-hover:text-blue-600'}`}>Language</p>
                <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Interface language</p>
              </div>
              <div className="relative">
                <select 
                  aria-label="Interface language"
                  value={selectedLanguage}
                  onChange={(e) => {
                    setSelectedLanguage(e.target.value);
                    triggerHaptic('selection');
                  }}
                  className={`appearance-none bg-transparent pl-4 pr-8 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-widest border transition-all cursor-pointer ${
                    theme === 'dark' 
                      ? 'text-blue-400 border-white/5 hover:bg-white/5' 
                      : 'text-blue-600 border-gray-100 hover:bg-gray-50'
                  }`}
                >
                  <option value="English">English</option>
                  <option value="Russian">Russian</option>
                  <option value="Turkish">Turkish</option>
                  <option value="Arabic">Arabic</option>
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                  <ChevronDown className="w-3 h-3" />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between group">
              <div className="space-y-1">
                <p className={`text-[10px] font-black uppercase tracking-tight transition-colors ${theme === 'dark' ? 'text-white group-hover:text-blue-400' : 'text-gray-900 group-hover:text-blue-600'}`}>Currency</p>
                <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Display & Input Currency</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <div className="relative">
                  <select 
                    aria-label="Display currency"
                    value={user?.currency || 'USD'}
                    onChange={(e) => {
                      handleCurrencyChange(e.target.value);
                      triggerHaptic('selection');
                    }}
                    disabled={isUpdatingCurrency}
                    className={`appearance-none bg-transparent pl-4 pr-8 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-widest border transition-all cursor-pointer ${
                      theme === 'dark' 
                        ? 'text-blue-400 border-white/5 hover:bg-white/5' 
                        : 'text-blue-600 border-gray-100 hover:bg-gray-50'
                    } ${isUpdatingCurrency ? 'opacity-50 cursor-wait' : ''}`}
                  >
                    {allowedCurrencies.map(curr => (
                      <option key={curr} value={curr}>{curr}</option>
                    ))}
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                    {isUpdatingCurrency ? (
                      <RefreshCcw className="w-3 h-3 animate-spin" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </div>
                </div>
                {currencyError && (
                  <p className="text-[8px] font-black text-red-500 uppercase tracking-widest">{currencyError}</p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between group">
              <div className="space-y-1">
                <p className={`text-[10px] font-black uppercase tracking-tight transition-colors ${theme === 'dark' ? 'text-white group-hover:text-blue-400' : 'text-gray-900 group-hover:text-blue-600'}`}>App Theme</p>
                <p className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>Light or Dark mode</p>
              </div>
              <button 
                onClick={toggleTheme}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest border transition-all active:scale-95 ${
                  theme === 'dark' 
                    ? 'bg-blue-500/10 border-blue-500/20 text-white hover:bg-blue-500/20' 
                    : 'bg-blue-50 border-blue-100 text-gray-900 hover:bg-blue-100'
                }`}
              >
                {theme === 'dark' ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-blue-400" />
                    <span>Dark</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-orange-400" />
                    <span>Light</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="space-y-4">
        <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 ${
          theme === 'dark' ? 'text-white/60' : 'text-gray-400'
        }`}>Management</h3>
        <div className="grid grid-cols-1 gap-3">
          <button 
            onClick={handleAddFunds}
            className={`flex items-center justify-between w-full p-5 rounded-2xl transition-all active:scale-[0.98] group border ${
            theme === 'dark' ? 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]' : 'bg-white border-gray-100 hover:bg-gray-50 shadow-sm'
          }`}>
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 ${
                theme === 'dark' ? 'bg-blue-500/10 text-blue-500 group-hover:bg-blue-600 group-hover:text-white group-hover:rotate-12' : 'bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white group-hover:rotate-12'
              }`}>
                <Plus className="w-6 h-6" />
              </div>
              <div className="text-left">
                <span className={`text-sm font-black uppercase tracking-tight block transition-colors ${
                  theme === 'dark' ? 'text-white group-hover:text-blue-400' : 'text-gray-900 group-hover:text-blue-600'
                }`}>Add Funds</span>
                <span className={`text-[10px] font-bold uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/60' : 'text-gray-400'
                }`}>Instant top up</span>
              </div>
            </div>
            <div className={`p-2 rounded-lg transition-all ${theme === 'dark' ? 'bg-white/5 text-white/40 group-hover:text-white' : 'bg-gray-50 text-gray-300 group-hover:text-gray-600'}`}>
              <ExternalLink className="w-4 h-4" />
            </div>
          </button>

          <button 
            onClick={() => handleTabChange('support')}
            className={`flex items-center justify-between w-full p-5 rounded-2xl transition-all active:scale-[0.98] group border ${
              theme === 'dark' ? 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]' : 'bg-white border-gray-100 hover:bg-gray-50 shadow-sm'
            }`}
          >
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 ${
                theme === 'dark' ? 'bg-purple-500/10 text-purple-500 group-hover:bg-purple-600 group-hover:text-white group-hover:-rotate-12' : 'bg-purple-50 text-purple-600 group-hover:bg-purple-600 group-hover:text-white group-hover:-rotate-12'
              }`}>
                <LifeBuoy className="w-6 h-6" />
              </div>
              <div className="text-left">
                <span className={`text-sm font-black uppercase tracking-tight block transition-colors ${
                  theme === 'dark' ? 'text-white group-hover:text-purple-400' : 'text-gray-900 group-hover:text-purple-600'
                }`}>Support Center</span>
                <span className={`text-[10px] font-bold uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/60' : 'text-gray-400'
                }`}>Get help from our team</span>
              </div>
            </div>
            <div className={`p-2 rounded-lg transition-all ${theme === 'dark' ? 'bg-white/5 text-white/40 group-hover:text-white' : 'bg-gray-50 text-gray-300 group-hover:text-gray-600'}`}>
              <ExternalLink className="w-4 h-4" />
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
