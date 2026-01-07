'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { HomeTab } from './tabs/HomeTab';
import { ServicesTab } from './tabs/ServicesTab';
import { NewOrderTab } from './tabs/NewOrderTab';
import { OrdersTab } from './tabs/OrdersTab';
import { AccountTab } from './tabs/AccountTab';
import { SupportTab } from './tabs/SupportTab';
import { 
  Home, 
  Search, 
  PlusCircle, 
  ClipboardList, 
  User as UserIcon, 
  LifeBuoy,
  Loader2
} from 'lucide-react';
import { User, Service, Order, Announcement } from '../types';

// Mock Skeletons
const HomeSkeleton = () => <div className="p-4 animate-pulse bg-white/5 rounded-2xl h-48" />;
const ServicesSkeleton = () => <div className="p-4 animate-pulse bg-white/5 rounded-2xl h-96" />;
const OrdersSkeleton = () => <div className="p-4 animate-pulse bg-white/5 rounded-2xl h-96" />;
const AccountSkeleton = () => <div className="p-4 animate-pulse bg-white/5 rounded-2xl h-64" />;

export default function MiniAppContent() {
  const [activeTab, setActiveTab] = useState('home');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [orderFormData, setOrderFormData] = useState<any>({
    link: '',
    quantity: 0,
    comments: '',
    usernames: '',
    hashtags: '',
    media_urls: '',
    custom_data: {}
  });
  const [historyView, setHistoryView] = useState<'orders' | 'transactions'>('orders');
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'processing' | 'in_progress' | 'completed' | 'partial' | 'canceled' | 'refills'>('all');
  
  // Missing states from modular tabs
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc' | 'popularity' | 'speed'>('default');
  const [selectedPlatformId, setSelectedPlatformId] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [showDescription, setShowDescription] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isOrdering, setIsOrdering] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<any>(null);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);
  const [tickets, setTickets] = useState<any[]>([]);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [referralStats, setReferralStats] = useState({ total_referrals: 0, total_earnings: 0 });
  const [referralLink, setReferralLink] = useState('');
  const [referralLeaderboard, setReferralLeaderboard] = useState([]);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [selectedLanguage, setSelectedLanguage] = useState('en');
  const [isUpdatingCurrency, setIsUpdatingCurrency] = useState(false);

  const [fxRates, setFxRates] = useState<Record<string, { rate: number; spread_pct: number }>>({
    'USD': { rate: 1, spread_pct: 0 }
  });

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [userRes, servicesRes, ordersRes, ticketsRes, fxRes] = await Promise.all([
        fetch('/api/miniapp/user'),
        fetch('/api/miniapp/services'),
        fetch('/api/miniapp/orders'),
        fetch('/api/miniapp/tickets'),
        fetch('/api/miniapp/fx')
      ]);

      if (userRes.ok) {
        const userData = await userRes.json();
        setUser(userData);
        setFavorites(userData.favorites || []);
        setReferralLink(`https://t.me/boost_pilotbot?start=ref_${userData.telegram_id}`);
      }
      if (servicesRes.ok) {
        const servicesData = await servicesRes.json();
        setServices(servicesData);
      }
      if (ordersRes.ok) {
        const ordersData = await ordersRes.json();
        setOrders(ordersData);
      }
      if (ticketsRes.ok) {
        const ticketsData = await ticketsRes.json();
        setTickets(ticketsData);
      }
      if (fxRes.ok) {
        const fxData = await fxRes.json();
        setFxRates(fxData);
      }
      
      setLoading(false);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAddFunds = async () => {
    const amount = prompt('Enter amount to add (USD):', '10');
    if (!amount || isNaN(Number(amount))) return;

    try {
      const res = await fetch('/api/miniapp/payments/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountUSD: Number(amount), gateway: 'heleket' })
      });

      const data = await res.json();
      if (res.ok && data.payment_url) {
        window.open(data.payment_url, '_blank');
      } else {
        alert(data.error || 'Failed to create payment');
      }
    } catch (error) {
      alert('Error initiating payment');
    }
  };

  const toggleFavorite = async (serviceId: number) => {
    try {
      const res = await fetch('/api/miniapp/user/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceId })
      });
      if (res.ok) {
        const data = await res.json();
        setFavorites(data.favorites);
        triggerHaptic('selection');
      }
    } catch (error) {
      console.error('Failed to toggle favorite:', error);
    }
  };

  const handleApplyPromo = async () => {
    const code = prompt('Enter promo code:');
    if (!code) return;

    setIsValidatingPromo(true);
    try {
      const res = await fetch('/api/miniapp/promo/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      const data = await res.json();
      if (res.ok) {
        setAppliedPromo(data.promo);
        triggerHaptic('success');
      } else {
        alert(data.error || 'Invalid promo code');
        triggerHaptic('error');
      }
    } catch (error) {
      alert('Failed to validate promo');
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handlePlaceOrder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedService) return;

    setIsOrdering(true);
    setValidationError(null);

    try {
      const res = await fetch('/api/miniapp/orders/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: selectedService.id,
          ...orderFormData,
          promo_code: appliedPromo?.code
        })
      });

      const data = await res.json();
      if (res.ok) {
        triggerHaptic('success');
        setActiveTab('orders');
        fetchData(); // Refresh user balance and orders
      } else {
        setValidationError(data.error || 'Failed to place order');
        triggerHaptic('error');
      }
    } catch (error) {
      setValidationError('Error placing order');
    } finally {
      setIsOrdering(false);
    }
  };

  const getPrice = useCallback((amount: number, currency?: string) => {
    const targetCurrency = currency || user?.currency || 'USD';
    const rateData = fxRates[targetCurrency] || { rate: 1, spread_pct: 0 };
    const convertedAmount = amount * rateData.rate * (1 + (rateData.spread_pct / 100));
    return { amount: convertedAmount, currency: targetCurrency };
  }, [fxRates, user?.currency]);

  const handleCurrencyChange = async (newCurrency: string) => {
    if (!user || isUpdatingCurrency) return;
    
    setIsUpdatingCurrency(true);
    try {
      const res = await fetch('/api/miniapp/user/currency', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currency: newCurrency })
      });

      if (res.ok) {
        setUser(prev => prev ? { ...prev, currency: newCurrency } : null);
        triggerHaptic('success');
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to update currency');
        triggerHaptic('error');
      }
    } catch (error) {
      alert('Error updating currency');
      triggerHaptic('error');
    } finally {
      setIsUpdatingCurrency(false);
    }
  };

  const allowedCurrencies = useMemo(() => Object.keys(fxRates), [fxRates]);

  const triggerHaptic = useCallback((style: any) => {
    if (typeof window !== 'undefined' && (window as any).Telegram?.WebApp?.HapticFeedback) {
      (window as any).Telegram.WebApp.HapticFeedback.impactOccurred(style);
    }
  }, []);

  const dbPlatforms = useMemo(() => {
    const platformsMap = new Map();
    services.forEach(s => {
      if (s.platforms) {
        platformsMap.set(s.platforms.id, s.platforms);
      }
    });
    return Array.from(platformsMap.values());
  }, [services]);

  const dbCategories = useMemo(() => {
    const categoriesMap = new Map();
    services.forEach(s => {
      if (s.categories) {
        categoriesMap.set(s.categories.id, {
          ...s.categories,
          platform_id: s.platforms?.id
        });
      }
    });
    return Array.from(categoriesMap.values());
  }, [services]);

  const filteredServices = useMemo(() => {
    return services.filter(s => {
      const matchesSearch = !searchQuery || 
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.category.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesPlatform = !selectedPlatformId || s.platforms?.id === selectedPlatformId;
      const matchesCategory = !selectedCategory || s.category === selectedCategory;
      const matchesFavorite = !showFavoritesOnly || favorites.includes(s.id);

      return matchesSearch && matchesPlatform && matchesCategory && matchesFavorite;
    });
  }, [services, searchQuery, selectedPlatformId, selectedCategory, showFavoritesOnly, favorites]);

  const sortedServices = useMemo(() => {
    const s = [...filteredServices];
    if (sortBy === 'price_asc') return s.sort((a, b) => a.rate_per_1000_base - b.rate_per_1000_base);
    if (sortBy === 'price_desc') return s.sort((a, b) => b.rate_per_1000_base - a.rate_per_1000_base);
    // Add other sort logics as needed
    return s;
  }, [filteredServices, sortBy]);

  const recommendedServices = useMemo(() => sortedServices.slice(0, 10), [sortedServices]);

  const canPlaceOrder = useMemo(() => {
     return !!(selectedService && orderFormData.link && (orderFormData.quantity || selectedService.type === 'custom_comments'));
   }, [selectedService, orderFormData]);

  if (loading && !user) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
      </div>
    );
  }

  const renderTab = () => {
    switch (activeTab) {
      case 'home':
        return (
          <HomeTab 
            theme={theme}
            user={user}
            loading={loading}
            orders={orders}
            services={recommendedServices} // Show top 10 as recommended
            promos={[]}
            announcements={announcements}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            handleTabChange={setActiveTab}
            handleAddFunds={handleAddFunds}
            setSelectedService={setSelectedService}
            setOrderFormData={setOrderFormData}
            getPrice={getPrice}
            triggerHaptic={triggerHaptic}
            HomeSkeleton={HomeSkeleton}
          />
        );
      case 'services':
        return (
          <ServicesTab 
            theme={theme}
            loading={loading}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            showFavoritesOnly={showFavoritesOnly}
            setShowFavoritesOnly={setShowFavoritesOnly}
            sortBy={sortBy}
            setSortBy={setSortBy}
            sortedServices={sortedServices}
            selectedPlatformId={selectedPlatformId}
            setSelectedPlatformId={setSelectedPlatformId}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            dbPlatforms={dbPlatforms}
            dbCategories={dbCategories}
            favorites={favorites}
            toggleFavorite={toggleFavorite}
            setSelectedService={setSelectedService}
            triggerHaptic={triggerHaptic}
            getPrice={getPrice}
            canSeeProviders={false}
            ServicesSkeleton={ServicesSkeleton}
            handleTabChange={setActiveTab}
          />
        );
      case 'new-order':
        return (
          <NewOrderTab 
            theme={theme}
            loading={loading}
            dbPlatforms={dbPlatforms}
            selectedPlatformId={selectedPlatformId}
            setSelectedPlatformId={setSelectedPlatformId}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            selectedService={selectedService}
            setSelectedService={setSelectedService}
            services={services}
            sortedServices={sortedServices}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            showDescription={showDescription}
            setShowDescription={setShowDescription}
            orderFormData={orderFormData}
            setOrderFormData={setOrderFormData}
            validationError={validationError}
            handlePlaceOrder={handlePlaceOrder}
            canPlaceOrder={canPlaceOrder}
            isOrdering={isOrdering}
            user={user}
            getPrice={getPrice}
            triggerHaptic={triggerHaptic}
            ServicesSkeleton={ServicesSkeleton}
            handleApplyPromo={handleApplyPromo}
            appliedPromo={appliedPromo}
            isValidatingPromo={isValidatingPromo}
            setAppliedPromo={setAppliedPromo}
          />
        );
      case 'orders':
        return (
          <OrdersTab 
            theme={theme}
            loading={loading}
            historyView={historyView}
            setHistoryView={setHistoryView}
            orderFilter={orderFilter}
            setOrderFilter={setOrderFilter}
            filteredOrders={orders}
            transactions={transactions}
            services={services}
            setSelectedService={setSelectedService}
            setOrderFormData={setOrderFormData}
            getPrice={getPrice}
            triggerHaptic={triggerHaptic}
            OrdersSkeleton={OrdersSkeleton}
            handleTabChange={setActiveTab}
          />
        );
      case 'account':
        return (
          <AccountTab 
            theme={theme}
            loading={loading}
            user={user}
            referralStats={referralStats}
            referralLink={referralLink}
            referralLeaderboard={referralLeaderboard}
            notificationsEnabled={notificationsEnabled}
            setNotificationsEnabled={setNotificationsEnabled}
            selectedLanguage={selectedLanguage}
            setSelectedLanguage={setSelectedLanguage}
            toggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
            allowedCurrencies={allowedCurrencies}
            handleCurrencyChange={handleCurrencyChange}
            isUpdatingCurrency={isUpdatingCurrency}
            handleAddFunds={handleAddFunds}
            handleTabChange={setActiveTab}
            getPrice={getPrice}
            triggerHaptic={triggerHaptic}
            AccountSkeleton={AccountSkeleton}
          />
        );
      case 'support':
        return (
          <SupportTab 
            theme={theme}
            loading={loading}
            tickets={tickets}
            setShowTicketModal={setShowTicketModal}
            setSelectedTicket={setSelectedTicket}
            triggerHaptic={triggerHaptic}
            SupportSkeleton={() => <div className="p-4 animate-pulse bg-white/5 rounded-2xl h-48" />}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className={`min-h-screen ${theme === 'dark' ? 'bg-[#050505] text-white' : 'bg-gray-50 text-gray-900'} pb-24`}>
      <main className="max-w-md mx-auto px-4 pt-6">
        {renderTab()}
      </main>

      {/* Navigation Bar */}
      <nav className={`fixed bottom-0 left-0 right-0 z-50 ${theme === 'dark' ? 'bg-black/80' : 'bg-white/80'} backdrop-blur-xl border-t ${theme === 'dark' ? 'border-white/5' : 'border-gray-200'}`}>
        <div className="max-w-md mx-auto px-6 h-20 flex items-center justify-between">
          {[
            { id: 'home', icon: Home, label: 'Home' },
            { id: 'services', icon: Search, label: 'Search' },
            { id: 'new-order', icon: PlusCircle, label: 'Order' },
            { id: 'orders', icon: ClipboardList, label: 'History' },
            { id: 'account', icon: UserIcon, label: 'Profile' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                triggerHaptic('light');
              }}
              className={`flex flex-col items-center gap-1.5 transition-all ${
                activeTab === tab.id 
                  ? 'text-blue-500 scale-110' 
                  : theme === 'dark' ? 'text-white/20' : 'text-gray-400'
              }`}
            >
              <tab.icon className="w-5 h-5" />
              <span className="text-[8px] font-black uppercase tracking-widest">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
