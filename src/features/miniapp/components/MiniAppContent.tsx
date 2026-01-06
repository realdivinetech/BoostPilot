'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, History, ShoppingCart, Wallet, ChevronRight, ArrowLeft, X, User as UserIcon, Bell, Plus, Minus, MessageSquare, ExternalLink, Clock, RefreshCcw, Heart, Send, Home, FileText, LifeBuoy, ShieldCheck, Zap, Copy, Languages, Globe, Moon, Sun } from 'lucide-react';
import { Skeleton } from "@/components/ui/skeleton";
import { User, Platform, Category, Service, Order, Announcement, Ticket, Promo, TabType, SERVICE_TYPE_FIELDS } from '../types';
import { getEffectiveMarkup, getServiceIcon, getPlatformIcon } from '../utils';

interface NavItemProps {
  id: TabType;
  label: string;
  icon: any;
  isActive: boolean;
  onClick: (id: TabType) => void;
  theme: 'light' | 'dark';
}

const NavItem = ({ id, label, icon: Icon, isActive, onClick, theme }: NavItemProps) => {
  return (
    <button 
      onClick={() => onClick(id)}
      aria-label={`${label} tab`}
      aria-current={isActive ? 'page' : undefined}
      className={`flex-1 flex flex-col items-center gap-1 py-1.5 rounded-xl transition-all duration-300 active:scale-95 ${
        isActive 
          ? 'text-[#007BFF]' 
          : theme === 'dark' ? 'text-[#888888]' : 'text-gray-400'
      }`}
    >
      <div className={`relative transition-all duration-300 ${isActive ? 'scale-110' : 'scale-100'}`}>
        <Icon className={`w-4 h-4 ${isActive ? 'stroke-[2.5px]' : 'stroke-[2px]'}`} />
        {isActive && (
          <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 bg-[#007BFF] rounded-full shadow-[0_0_8px_rgba(0,123,255,0.5)]"></div>
        )}
      </div>
      <span className={`text-[9px] uppercase tracking-tighter transition-all duration-300 ${
         isActive ? 'opacity-100 font-black' : 'opacity-60 font-bold'
       }`}>
        {label}
      </span>
    </button>
  );
};

const HomeSkeleton = ({ theme }: { theme: 'light' | 'dark' }) => (
  <div className="space-y-8 animate-in fade-in duration-500">
    {/* Hero Skeleton */}
    <Skeleton className="h-[200px] w-full rounded-[32px]" />
    
    {/* Stats Skeleton */}
    <div className="grid grid-cols-2 gap-4">
      <Skeleton className="h-[120px] rounded-[24px]" />
      <Skeleton className="h-[120px] rounded-[24px]" />
    </div>

    {/* Quick Reorder Skeleton */}
    <div className="space-y-4">
      <div className="flex justify-between items-center px-1">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-12" />
      </div>
      <div className="flex gap-4 overflow-x-hidden -mx-4 px-4">
        <Skeleton className="h-[160px] w-[280px] flex-shrink-0 rounded-[24px]" />
        <Skeleton className="h-[160px] w-[280px] flex-shrink-0 rounded-[24px]" />
      </div>
    </div>
  </div>
);

const ServicesSkeleton = () => (
  <div className="space-y-6 animate-in fade-in duration-500">
    {/* Search & Filter Skeleton */}
    <div className="space-y-4">
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="flex gap-2 overflow-x-hidden">
        {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-10 w-24 flex-shrink-0 rounded-xl" />)}
      </div>
    </div>

    {/* Services List Skeleton */}
    <div className="space-y-3">
       {[1, 2, 3, 4, 5].map(i => (
         <Skeleton key={i} className="h-24 w-full rounded-2xl" />
       ))}
     </div>
   </div>
 );
 
 const OrdersSkeleton = () => (
   <div className="space-y-6 animate-in fade-in duration-500">
     <div className="flex justify-between items-center px-1">
       <div className="space-y-2">
         <Skeleton className="h-3 w-24" />
         <Skeleton className="h-2 w-16" />
       </div>
       <div className="flex gap-2">
         {[1, 2, 3].map(i => <Skeleton key={i} className="h-8 w-16 rounded-xl" />)}
       </div>
     </div>
     <div className="space-y-4">
       {[1, 2, 3, 4].map(i => (
         <Skeleton key={i} className="h-32 w-full rounded-[32px]" />
       ))}
     </div>
   </div>
 );
 
 const SupportSkeleton = () => (
   <div className="space-y-6 animate-in fade-in duration-500">
     <div className="flex justify-between items-center px-1">
       <div className="space-y-2">
         <Skeleton className="h-3 w-24" />
         <Skeleton className="h-2 w-16" />
       </div>
       <Skeleton className="h-10 w-32 rounded-2xl" />
     </div>
     <div className="space-y-4">
       {[1, 2, 3].map(i => (
         <Skeleton key={i} className="h-24 w-full rounded-[32px]" />
       ))}
     </div>
   </div>
 );
 
 const AccountSkeleton = ({ theme }: { theme: 'light' | 'dark' }) => (
  <div className="space-y-8 animate-in fade-in duration-500">
    {/* Profile Card Skeleton */}
    <Skeleton className="h-[300px] w-full rounded-[40px]" />
    
    {/* Settings Grid Skeleton */}
    <div className="grid grid-cols-2 gap-4">
      {[1, 2, 3, 4].map(i => (
        <Skeleton key={i} className="h-24 rounded-[24px]" />
      ))}
    </div>

    {/* Footer Skeleton */}
    <div className="flex flex-col items-center gap-2 py-4">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-3 w-24" />
    </div>
  </div>
);

const allowedCurrencies = [
  'USD', 'EUR', 'GBP', 'INR', 'PKR', 'BDT', 'RUB', 'TRY', 'NGN', 'EGP', 'MYR', 'IDR', 'GHS', 'KES', 'ZAR'
];

export default function MiniAppContent() {
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  const getWebApp = useCallback(async () => {
    if (typeof window !== "undefined") {
      const { default: WebApp } = await import('@twa-dev/sdk');
      return WebApp;
    }
    return null;
  }, []);

  const triggerHaptic = useCallback(async (type: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection' = 'light') => {
    try {
      const WebApp = await getWebApp();
      if (WebApp && WebApp.HapticFeedback) {
        if (type === 'selection') {
          WebApp.HapticFeedback.selectionChanged();
        } else if (['success', 'warning', 'error'].includes(type)) {
          WebApp.HapticFeedback.notificationOccurred(type as any);
        } else {
          WebApp.HapticFeedback.impactOccurred(type as any);
        }
      }
    } catch (e) {}
  }, [getWebApp]);

  useEffect(() => {
    setMounted(true);
    
    // Global error capture for Telegram WebView
    if (typeof window !== "undefined") {
      window.onerror = function (msg, url, line, col, error) {
        // You could also send this to your backend
        console.error('MiniApp Error:', { msg, url, line, col, error });
        // alert(`Error: ${msg}`); // Only for debugging
      };

      // Check for stored theme
      try {
        const stored = localStorage.getItem('bp_theme');
        if (stored === 'light' || stored === 'dark') {
          setTheme(stored);
          document.documentElement.classList.toggle('dark', stored === 'dark');
        }
      } catch (e) {}
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle('dark', newTheme === 'dark');
      try {
        localStorage.setItem('bp_theme', newTheme);
      } catch (e) {}
    }
    triggerHaptic('light');
  };

  const router = useRouter();
  
  const [user, setUser] = useState<User | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [fxRates, setFxRates] = useState<any[]>([]);
  const [isUpdatingCurrency, setIsUpdatingCurrency] = useState(false);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [dbPlatforms, setDbPlatforms] = useState<Platform[]>([]);
  const [dbCategories, setDbCategories] = useState<Category[]>([]);
  const [selectedPlatformId, setSelectedPlatformId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  
  const [activeTab, setActiveTab] = useState<TabType>('home');
  const [navHistory, setNavHistory] = useState<string[]>([]);
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'processing' | 'completed' | 'partial' | 'in_progress' | 'canceled' | 'refills'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);
  const [orderFormData, setOrderFormData] = useState({ 
    link: '', 
    quantity: 0, 
    promo_code: '', 
    runs: 0, 
    interval: 0,
    details: {} as Record<string, any>
  });
  const [isOrdering, setIsOrdering] = useState(false);
  const [isCreatingTicket, setIsCreatingTicket] = useState(false);
  const [replyMessage, setReplyMessage] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [appliedPromo, setAppliedPromo] = useState<Promo | null>(null);
  const [ticketFormData, setTicketFormData] = useState({ subject: '', message: '', category: 'general' });
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(10);
  const [selectedGateway, setSelectedGateway] = useState<string>('heleket');
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false);
  const [gateways, setGateways] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [historyView, setHistoryView] = useState<'orders' | 'transactions'>('orders');
  
  // Referral & Settings State
  const [referralStats, setReferralStats] = useState<any>(null);
  const [referralLink, setReferralLink] = useState<string>('');
  const [referralLeaderboard, setReferralLeaderboard] = useState<any[]>([]);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [selectedLanguage, setSelectedLanguage] = useState('English');

  const fetchReferralData = useCallback(async () => {
    try {
      const WebApp = await getWebApp();
      const headers = { 'x-telegram-init-data': WebApp?.initData || '' };
      const res = await fetch('/api/miniapp/user/referrals', { headers });
      if (res.ok) {
        const data = await res.json();
        setReferralStats(data.stats);
        setReferralLink(data.link);
        setReferralLeaderboard(data.leaderboard);
      }
    } catch (error) {
      console.error('Failed to fetch referral data:', error);
    }
  }, [getWebApp]);

  const fetchData = useCallback(async () => {
    try {
      const WebApp = await getWebApp();
      const initData = WebApp?.initData || '';
      const headers = { 'x-telegram-init-data': initData };
      
      const results = await Promise.allSettled([
        fetch('/api/miniapp/user', { headers }),
        fetch('/api/miniapp/services', { headers }),
        fetch('/api/miniapp/orders', { headers }),
        fetch('/api/miniapp/announcements', { headers }),
        fetch('/api/miniapp/tickets', { headers }),
        fetch('/api/miniapp/promos', { headers }),
        fetch('/api/miniapp/fx', { headers }),
        fetch('/api/miniapp/platforms', { headers }),
        fetch('/api/miniapp/categories', { headers }),
        fetch('/api/miniapp/user/favorites', { headers }),
        fetch('/api/miniapp/payments/gateways', { headers }),
        fetch('/api/miniapp/payments/transactions', { headers }),
        fetch('/api/miniapp/user/referrals', { headers })
      ]);

      const [userRes, servicesRes, ordersRes, announcementsRes, ticketsRes, promosRes, fxRes, platformsRes, categoriesRes, favoritesRes, gatewaysRes, transactionsRes, referralsRes] = results.map(r => r.status === 'fulfilled' ? r.value : null);

      if (userRes?.ok) setUser(await userRes.json());
      
      if (servicesRes?.ok) {
        const servicesData = await servicesRes.json();
        setServices(Array.isArray(servicesData) ? servicesData.filter(Boolean) : []);
      }

      if (ordersRes?.ok) {
        const ordersData = await ordersRes.json();
        setOrders(Array.isArray(ordersData) ? ordersData.filter(Boolean) : []);
      }
      if (announcementsRes?.ok) {
        const annData = await announcementsRes.json();
        setAnnouncements(Array.isArray(annData) ? annData.filter(Boolean) : []);
      }
      if (ticketsRes?.ok) {
        const ticketsData = await ticketsRes.json();
        setTickets(Array.isArray(ticketsData) ? ticketsData.filter(Boolean) : []);
      }
      if (promosRes?.ok) {
        const promosData = await promosRes.json();
        setPromos(Array.isArray(promosData) ? promosData.filter(Boolean) : []);
      }
      if (fxRes?.ok) {
        const fxData = await fxRes.json();
        setFxRates(Array.isArray(fxData) ? fxData.filter(Boolean) : []);
      }
      if (platformsRes?.ok) {
        const platformsData = await platformsRes.json();
        setDbPlatforms(Array.isArray(platformsData) ? platformsData.filter(Boolean) : []);
      }
      if (categoriesRes?.ok) {
        const categoriesData = await categoriesRes.json();
        setDbCategories(Array.isArray(categoriesData) ? categoriesData.filter(Boolean) : []);
      }
      if (favoritesRes?.ok) {
        const favoritesData = await favoritesRes.json();
        setFavorites(Array.isArray(favoritesData) ? favoritesData.filter(Boolean) : []);
      }
      if (gatewaysRes?.ok) {
        const gatewaysData = await gatewaysRes.json();
        setGateways(Array.isArray(gatewaysData) ? gatewaysData.filter(Boolean) : []);
      }
      if (transactionsRes?.ok) {
        const transactionsData = await transactionsRes.json();
        setTransactions(Array.isArray(transactionsData) ? transactionsData.filter(Boolean) : []);
      }
      if (referralsRes?.ok) {
        const data = await referralsRes.json();
        setReferralStats(data.stats);
        setReferralLink(data.link);
        setReferralLeaderboard(data.leaderboard);
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
      setIsInitialLoading(false);
    }
  }, [getWebApp]);

  const handleTabChange = useCallback(async (tab: TabType, pushToHistory = true) => {
    if (pushToHistory && activeTab !== tab) {
      setNavHistory(prev => [...prev, activeTab]);
    }
    setActiveTab(tab);
    triggerHaptic('light');

    // Refresh data when switching to certain tabs
    if (['account', 'orders', 'support'].includes(tab)) {
      fetchData();
    }
  }, [triggerHaptic, activeTab, fetchData]);

  const getPrice = useCallback((amount: number, fromCurrency: string = 'USD') => {
    if (!user) return { amount, currency: fromCurrency };
    const targetCurrency = user.currency || 'USD';
    
    if (fromCurrency === targetCurrency) return { amount, currency: targetCurrency };

    const rates = Array.isArray(fxRates) ? fxRates : [];
    
    // 1. Convert source to USD
    let amountInUSD = amount;
    if (fromCurrency !== 'USD') {
      const fromRate = rates.find(r => r && r.target_currency === fromCurrency);
      if (fromRate) {
        amountInUSD = amount / (fromRate.rate || 1);
      }
    }

    // 2. Convert USD to target
    if (targetCurrency === 'USD') return { amount: amountInUSD, currency: 'USD' };
    
    const targetRate = rates.find(r => r && r.target_currency === targetCurrency);
    if (!targetRate) return { amount: amountInUSD, currency: 'USD' };
    
    const converted = amountInUSD * (targetRate.rate || 1) * (1 + ((targetRate.spread_pct || 0) / 100));
    return { amount: converted, currency: targetCurrency };
  }, [user, fxRates]);

  const handleCurrencyChange = async (currency: string) => {
    if (!user || isUpdatingCurrency) return;
    setIsUpdatingCurrency(true);
    try {
      const WebApp = await getWebApp();
      const res = await fetch('/api/miniapp/user/currency', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp?.initData || ''
        },
        body: JSON.stringify({ currency })
      });

      if (res.ok) {
        triggerHaptic('success');
        setUser(prev => prev ? { ...prev, currency } : null);
      } else {
        const err = await res.json();
        triggerHaptic('error');
        alert(err.error || 'Failed to update currency');
      }
    } catch (error) {
      console.error('Currency update error:', error);
    } finally {
      setIsUpdatingCurrency(false);
    }
  };

  const handleAddFunds = useCallback(async () => {
    triggerHaptic('medium');
    handleTabChange('add_funds');
  }, [handleTabChange, triggerHaptic]);

  const handleBack = useCallback(() => {
    if (showTicketModal) {
      setShowTicketModal(false);
      triggerHaptic('light');
    } else if (selectedTicket) {
      setSelectedTicket(null);
      triggerHaptic('light');
    } else if (selectedService) {
      setSelectedService(null);
      triggerHaptic('light');
    } else if (navHistory.length > 0) {
      const newHistory = [...navHistory];
      const prevTab = newHistory.pop() as any;
      setNavHistory(newHistory);
      setActiveTab(prevTab);
      triggerHaptic('light');
    } else if (activeTab !== 'home') {
      setActiveTab('home');
      triggerHaptic('light');
    }
  }, [showTicketModal, selectedTicket, selectedService, navHistory, activeTab, triggerHaptic]);

  // Handle Telegram BackButton
  useEffect(() => {
    const syncBackButton = async () => {
      const WebApp = await getWebApp();
      if (!WebApp || !WebApp.BackButton) return;

      const shouldShow = navHistory.length > 0 || 
                         activeTab !== 'home' || 
                         !!selectedService || 
                         !!selectedTicket || 
                         showTicketModal;

      if (shouldShow) {
        WebApp.BackButton.show();
        WebApp.BackButton.onClick(handleBack);
      } else {
        WebApp.BackButton.hide();
        WebApp.BackButton.offClick(handleBack);
      }
    };

    syncBackButton();

    return () => {
      const cleanup = async () => {
        const WebApp = await getWebApp();
        if (WebApp && WebApp.BackButton) {
          WebApp.BackButton.offClick(handleBack);
        }
      };
      cleanup();
    };
  }, [navHistory, activeTab, selectedService, selectedTicket, showTicketModal, handleBack, getWebApp]);
  const handleCreateInvoice = async () => {
    if (isCreatingInvoice || paymentAmount <= 0) return;
    setIsCreatingInvoice(true);
    triggerHaptic('medium');

    try {
      const WebApp = await getWebApp();
      const res = await fetch('/api/miniapp/payments/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp?.initData || ''
        },
        body: JSON.stringify({ 
          amountUSD: paymentAmount,
          gateway: selectedGateway
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        triggerHaptic('success');
        // Open payment URL in external browser or Telegram's internal browser
        if (WebApp && WebApp.openLink) {
          WebApp.openLink(data.paymentUrl);
        } else {
          window.open(data.paymentUrl, '_blank');
        }
      } else {
        triggerHaptic('error');
        alert(data.error || 'Failed to create payment invoice');
      }
    } catch (error) {
      console.error('Payment creation error:', error);
      triggerHaptic('error');
      alert('An unexpected error occurred. Please try again.');
    } finally {
      setIsCreatingInvoice(false);
    }
  };

  const refills = useMemo(() => {
    return Array.isArray(orders) ? orders.filter(o => o && o.refill_status && o.refill_status !== 'none') : [];
  }, [orders]);

  const calculatedCost = useMemo(() => {
    if (!selectedService) return 0;
    const markup = getEffectiveMarkup(selectedService);
    const rateUsd = selectedService.rate_per_1000_base * (1 + (markup / 100));
    
    // For drip-feed, total quantity = runs * quantity_per_run
    const totalQty = (orderFormData.runs && orderFormData.runs > 0) 
      ? (orderFormData.quantity || 0) * orderFormData.runs 
      : (orderFormData.quantity || 0);

    let cost = (rateUsd / 1000) * totalQty;

    // Apply promo discount
    if (orderFormData.promo_code) {
      const activePromos = Array.isArray(promos) ? promos : [];
      const promo = appliedPromo?.code === orderFormData.promo_code 
        ? appliedPromo 
        : activePromos.find(p => p && p.code === orderFormData.promo_code && p.active);
        
      if (promo) {
        if (promo.discount_type === 'percent') {
          cost = cost * (1 - (promo.value / 100));
        } else {
          cost = Math.max(0, cost - promo.value);
        }
      }
    }

    const price = getPrice(cost);
    return price.amount;
  }, [selectedService, orderFormData.quantity, orderFormData.runs, orderFormData.promo_code, promos, getPrice, appliedPromo]);

  const canPlaceOrder = useMemo(() => {
    if (!selectedService || !user) return false;
    const balanceInCurrency = getPrice(user.balance || 0, 'USD').amount;
    const hasEnoughBalance = balanceInCurrency >= calculatedCost;
    const withinLimits = (orderFormData.quantity || 0) >= selectedService.min_qty && (orderFormData.quantity || 0) <= selectedService.max_qty;
    return !isOrdering && hasEnoughBalance && withinLimits;
  }, [isOrdering, user, calculatedCost, orderFormData.quantity, selectedService, getPrice]);

  const canSeeProviders = useMemo(() => {
    if (!user || !user.role) return false;
    return user.role === 'owner' || user.role === 'admin';
  }, [user]);

  useEffect(() => {
    if (selectedServiceId && services.length > 0) {
      const service = services.find(s => s.id === selectedServiceId);
      if (service) {
        setSelectedService(service);
        setSelectedServiceId(null); // Reset after selecting
      }
    }
  }, [selectedServiceId, services]);

  useEffect(() => {
    // Dynamically import WebApp only on client side
    const initWebApp = async () => {
      try {
        const WebApp = await getWebApp();
        if (!WebApp) {
          console.error('WebApp not found');
          return;
        }

        WebApp.ready();
        WebApp.expand();
        
        // Set header color based on theme
        try {
          WebApp.setHeaderColor(theme === 'dark' ? '#050505' : '#F8FAFC');
        } catch (e) {}
        
        // Check for user ID in initDataUnsafe
        const tgUser = WebApp.initDataUnsafe?.user;
        
        if (!tgUser || !tgUser.id) {
          // If no user ID, check if we are in development or test mode
          if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
            console.log('MiniApp: No Telegram user found, but allowing access in development/test mode');
          } else {
            // If no user ID and not in development, redirect to access-denied
            router.push('/access-denied');
            return;
          }
        }

        // Apply theme from Telegram themeParams if available
        if (WebApp.themeParams) {
          const tgTheme = WebApp.colorScheme || (WebApp.themeParams.bg_color ? (
            // Simple logic to detect if bg_color is dark or light
            WebApp.themeParams.bg_color.startsWith('#0') || WebApp.themeParams.bg_color.startsWith('#1') ? 'dark' : 'light'
          ) : 'dark');
          // We could use tgTheme here if we want to sync with Telegram theme
        }

        // Check for start_param (deep linking)
        const startParam = WebApp.initDataUnsafe?.start_param;
        if (startParam) {
          if (startParam === 'services') handleTabChange('services');
          else if (startParam === 'orders' || startParam === 'history') handleTabChange('orders');
          else if (startParam === 'support' || startParam === 'tickets') handleTabChange('support');
          else if (startParam === 'account') handleTabChange('account');
          else if (startParam === 'refills') handleTabChange('orders');
          else if (startParam === 'favorites') {
            handleTabChange('services');
            setShowFavoritesOnly(true);
          }
          else if (startParam.startsWith('svc_')) {
            const svcId = parseInt(startParam.replace('svc_', ''));
            if (!isNaN(svcId)) {
              setSelectedServiceId(svcId);
              handleTabChange('services');
            }
          }
        }

        fetchData();
      } catch (err) {
        console.error('Error initializing WebApp:', err);
        // Fallback for development or if outside Telegram
        if (process.env.NODE_ENV !== 'development') {
          router.push('/access-denied');
        } else {
          setLoading(false);
          setIsInitialLoading(false);
        }
      }
    };

    initWebApp();
  }, [router, theme, getWebApp, handleTabChange, fetchData]);

  const categories = useMemo(() => {
    if (!Array.isArray(services)) return [];
    const cats = new Set(services.filter(Boolean).map(s => s.categories?.name || s.category || 'General'));
    return Array.from(cats).filter(Boolean).sort();
  }, [services]);

  const platforms = useMemo(() => {
    if (!Array.isArray(services)) return [];
    const plats = new Set(services.filter(Boolean).map(s => s.platforms?.name).filter(Boolean));
    return Array.from(plats).sort();
  }, [services]);

  const filteredOrders = useMemo(() => {
    if (!Array.isArray(orders)) return [];
    if (orderFilter === 'all') return orders.filter(Boolean);
    if (orderFilter === 'refills') return orders.filter(o => o && o.refill_status && o.refill_status !== 'none' && o.refill_status !== 'null');
    return orders.filter(o => {
      if (!o || !o.status) return false;
      const status = o.status.toLowerCase();
      const filter = orderFilter.toLowerCase();
      if (filter === 'completed') return status === 'completed' || status === 'complete';
      if (filter === 'in_progress') return status === 'in_progress' || status === 'inprogress' || status === 'processing';
      if (filter === 'canceled') return status === 'canceled' || status === 'cancelled';
      return status === filter;
    });
  }, [orders, orderFilter]);

  const filteredServices = useMemo(() => {
    if (!Array.isArray(services)) return [];
    const filtered = services.filter(s => {
      if (!s) return false;
      const categoryName = s.categories?.name || s.category || 'General';
      const platformName = s.platforms?.name || '';
      const serviceName = s.name || '';
      const serviceDesc = s.description || '';
      
      const matchesSearch = serviceName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          serviceDesc.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          categoryName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          platformName.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesPlatform = !selectedPlatformId || s.platforms?.id === selectedPlatformId;
      const matchesCategory = !selectedCategory || categoryName === selectedCategory;
      const matchesFavorites = !showFavoritesOnly || (Array.isArray(favorites) && favorites.includes(s.id));
      return matchesSearch && matchesPlatform && matchesCategory && matchesFavorites;
    });
    return filtered;
  }, [services, searchQuery, selectedCategory, selectedPlatformId, showFavoritesOnly, favorites]);

  const [sortBy, setSortBy] = useState<'id' | 'price_asc' | 'price_desc' | 'speed' | 'popularity' | 'default'>('default');

  const sortedServices = useMemo(() => {
    let sorted = [...filteredServices];
    
    // If no search query, apply grouping logic
    if (!searchQuery) {
      sorted.sort((a, b) => {
        if (!a || !b) return 0;
        // 1. Group by platform sort_order, then name
        const sortA = a.platforms?.sort_order ?? 0;
        const sortB = b.platforms?.sort_order ?? 0;
        if (sortA !== sortB) return sortA - sortB;
        
        const platA = a.platforms?.name || '';
        const platB = b.platforms?.name || '';
        if (platA !== platB) return platA.localeCompare(platB);

        // 2. Group by category sort_order, then name
        const cSortA = a.categories?.sort_order ?? 0;
        const cSortB = b.categories?.sort_order ?? 0;
        if (cSortA !== cSortB) return cSortA - cSortB;

        const catA = a.categories?.name || a.category || '';
        const catB = b.categories?.name || b.category || '';
        if (catA !== catB) return catA.localeCompare(catB);

        // 3. Apply selected sort within category
        const currentCatObj = a.categories;
        const effectiveSort = sortBy === 'default' ? (currentCatObj?.default_sort || 'default') : sortBy;

        switch (effectiveSort) {
          case 'price_asc':
            const priceA = (a.rate_per_1000_base || 0) * (1 + (getEffectiveMarkup(a) / 100));
            const priceB = (b.rate_per_1000_base || 0) * (1 + (getEffectiveMarkup(b) / 100));
            return priceA - priceB;
          case 'price_desc':
            const priceA_desc = (a.rate_per_1000_base || 0) * (1 + (getEffectiveMarkup(a) / 100));
            const priceB_desc = (b.rate_per_1000_base || 0) * (1 + (getEffectiveMarkup(b) / 100));
            return priceB_desc - priceA_desc;
          case 'popularity':
            return (b.popularity || 0) - (a.popularity || 0);
          case 'speed':
            return (a.eta_hint || '').localeCompare(b.eta_hint || '');
          case 'default':
            // Use service's own sort_order if available
            const sSortA = a.sort_order ?? 0;
            const sSortB = b.sort_order ?? 0;
            if (sSortA !== sSortB) return sSortA - sSortB;
            return a.id - b.id;
          case 'id':
          default:
            return a.id - b.id;
        }
      });
      return sorted;
    }

    // If searching, use the selected sort but prioritize search relevance
    const effectiveSort = sortBy === 'default' ? 'default' : sortBy;

    switch (effectiveSort) {
      case 'price_asc':
        sorted.sort((a, b) => {
          if (!a || !b) return 0;
          const priceA = (a.rate_per_1000_base || 0) * (1 + (getEffectiveMarkup(a) / 100));
          const priceB = (b.rate_per_1000_base || 0) * (1 + (getEffectiveMarkup(b) / 100));
          return priceA - priceB;
        });
        break;
      case 'price_desc':
        sorted.sort((a, b) => {
          if (!a || !b) return 0;
          const priceA = (a.rate_per_1000_base || 0) * (1 + (getEffectiveMarkup(a) / 100));
          const priceB = (b.rate_per_1000_base || 0) * (1 + (getEffectiveMarkup(b) / 100));
          return priceB - priceA;
        });
        break;
      case 'popularity':
        sorted.sort((a, b) => {
          if (!a || !b) return 0;
          return (b.popularity || 0) - (a.popularity || 0);
        });
        break;
      case 'speed':
        sorted.sort((a, b) => {
          if (!a || !b) return 0;
          return (a.eta_hint || '').localeCompare(b.eta_hint || '');
        });
        break;
      case 'default':
        sorted.sort((a, b) => {
          if (!a || !b) return 0;
          return (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id;
        });
        break;
      case 'id':
      default:
        sorted.sort((a, b) => {
          if (!a || !b) return 0;
          return a.id - b.id;
        });
        break;
    }
    return sorted;
  }, [filteredServices, sortBy, searchQuery]);

  const handleOrderAction = async (orderId: string, action: 'cancel' | 'refill') => {
    try {
      const WebApp = await getWebApp();
      triggerHaptic('medium');
      
      const response = await fetch(`/api/miniapp/orders/${orderId}/action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp.initData || ''
        },
        body: JSON.stringify({ action })
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Action failed');

      // Update local state
      setOrders(prev => prev.map(o => 
        o.id === orderId ? { 
          ...o, 
          status: action === 'cancel' ? 'cancelled' : o.status,
          refill_status: action === 'refill' ? 'pending' : o.refill_status 
        } : o
      ));
      
      WebApp.showAlert(result.message || `Order ${action} request submitted!`);
    } catch (err: any) {
      const WebApp = await getWebApp();
      WebApp.showAlert(err.message);
    }
  };

  const handleApplyPromo = async () => {
    if (!orderFormData.promo_code.trim() || isValidatingPromo) return;

    setIsValidatingPromo(true);
    try {
      const WebApp = await getWebApp();
      const res = await fetch('/api/miniapp/promo/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp.initData
        },
        body: JSON.stringify({ code: orderFormData.promo_code })
      });

      if (res.ok) {
        const promo = await res.json();
        setAppliedPromo(promo);
        triggerHaptic('success');
        WebApp.showAlert(`Promo code applied! You get a ${promo.discount_type === 'percent' ? promo.value + '%' : '$' + promo.value} discount.`);
      } else {
        const err = await res.json();
        setAppliedPromo(null);
        triggerHaptic('error');
        WebApp.showAlert(err.error || 'Invalid promo code');
      }
    } catch (error) {
      console.error('Promo validation error:', error);
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyMessage.trim() || isSendingReply) return;

    setIsSendingReply(true);
    try {
      const WebApp = await getWebApp();
      const res = await fetch(`/api/miniapp/tickets/${selectedTicket.id}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp.initData
        },
        body: JSON.stringify({ message: replyMessage })
      });

      if (res.ok) {
        const newMessage = await res.json();
        triggerHaptic('success');
        
        const updateTicket = (t: any) => ({
          ...t,
          ticket_messages: [...t.ticket_messages, newMessage],
          status: t.status === 'closed' ? 'open' : t.status,
          updated_at: new Date().toISOString()
        });

        setSelectedTicket(prev => prev ? updateTicket(prev) : null);
        setTickets(prev => prev.map(t => t.id === selectedTicket.id ? updateTicket(t) : t));
        setReplyMessage('');
      } else {
        const err = await res.json();
        triggerHaptic('error');
        alert(err.error || 'Failed to send reply');
      }
    } catch (error) {
      console.error('Reply error:', error);
      triggerHaptic('error');
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreatingTicket) return;

    setIsCreatingTicket(true);
    try {
      const WebApp = await getWebApp();
      const res = await fetch('/api/miniapp/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp.initData
        },
        body: JSON.stringify(ticketFormData)
      });

      if (res.ok) {
        const newTicket = await res.json();
        setTickets(prev => [newTicket, ...prev]);
        setShowTicketModal(false);
        setTicketFormData({ subject: '', message: '', category: 'general' });
        triggerHaptic('success');
      } else {
        const err = await res.json();
        triggerHaptic('error');
        alert(err.error || 'Failed to create ticket');
      }
    } catch (error) {
      console.error('Error creating ticket:', error);
      triggerHaptic('error');
    } finally {
      setIsCreatingTicket(false);
    }
  };

  const handlePlaceOrder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canPlaceOrder) return;

    setIsOrdering(true);
    try {
      const WebApp = await getWebApp();
      const res = await fetch('/api/miniapp/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp?.initData || ''
        },
        body: JSON.stringify({
          serviceId: selectedService?.id,
          link: orderFormData.link,
          quantity: orderFormData.quantity,
          promo_code: orderFormData.promo_code,
          runs: orderFormData.runs > 0 ? orderFormData.runs : undefined,
          interval: orderFormData.interval > 0 ? orderFormData.interval : undefined,
          details: orderFormData.details
        })
      });

      if (res.ok) {
        const result = await res.json();
        setOrders(prev => [result.order, ...prev]);
        setSelectedService(null);
        setOrderFormData({ 
          link: '', 
          quantity: 0, 
          promo_code: '', 
          runs: 0, 
          interval: 0,
          details: {}
        });
        
        // Refresh user data to update balance
        const headers = { 'x-telegram-init-data': WebApp?.initData || '' };
        const userRes = await fetch('/api/miniapp/user', { headers });
        if (userRes.ok) setUser(await userRes.json());
        
        triggerHaptic('success');
        WebApp?.showAlert('Order placed successfully!');
        
        // Navigate to history after successful order
        setActiveTab('orders');
      } else {
        const err = await res.json();
        triggerHaptic('error');
        WebApp?.showAlert(err.error || 'Failed to place order');
      }
    } catch (error) {
      console.error('Order error:', error);
      triggerHaptic('error');
    } finally {
      setIsOrdering(false);
    }
  };

  const toggleFavorite = async (serviceId: number) => {
    if (!user) return;
    const isFav = favorites.includes(serviceId);
    const action = isFav ? 'remove' : 'add';
    
    // Optimistic update
    setFavorites(prev => isFav ? prev.filter(id => id !== serviceId) : [...prev, serviceId]);
    triggerHaptic('selection');

    try {
      const WebApp = await getWebApp();
      const res = await fetch('/api/miniapp/user/favorites', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp?.initData || ''
        },
        body: JSON.stringify({ serviceId, action })
      });

      if (!res.ok) {
        // Rollback
        setFavorites(prev => isFav ? [...prev, serviceId] : prev.filter(id => id !== serviceId));
        triggerHaptic('error');
      }
    } catch (error) {
      console.error('Favorite error:', error);
      // Rollback
      setFavorites(prev => isFav ? [...prev, serviceId] : prev.filter(id => id !== serviceId));
    }
  };

  if (!mounted) return null;

  if (isInitialLoading) {
    return (
      <div className={`min-h-screen ${theme === 'dark' ? 'bg-[#050505]' : 'bg-gray-50'} flex items-center justify-center relative overflow-hidden transition-colors duration-300`}>
        {/* Background Glows */}
        <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 ${theme === 'dark' ? 'bg-blue-600/20' : 'bg-blue-600/10'} rounded-full blur-[100px] animate-pulse`}></div>
        <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 ${theme === 'dark' ? 'bg-purple-600/10' : 'bg-purple-600/5'} rounded-full blur-[120px] animate-pulse delay-700`}></div>

        <div className="relative z-10 flex flex-col items-center gap-8">
          <div className="relative">
            <div className={`w-20 h-20 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-[24px] flex items-center justify-center shadow-2xl ${theme === 'dark' ? 'shadow-blue-600/40' : 'shadow-blue-600/20'} animate-bounce`}>
              <ShoppingCart className="w-10 h-10 text-white" />
            </div>
            <div className={`absolute -top-2 -right-2 w-6 h-6 bg-green-500 rounded-full border-4 ${theme === 'dark' ? 'border-[#050505]' : 'border-gray-50'} animate-pulse`}></div>
          </div>
          
          <div className="space-y-3 text-center">
            <h2 className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} uppercase tracking-[0.3em] animate-pulse`}>BoostPilot</h2>
            <div className="flex flex-col items-center gap-2">
              <div className={`w-48 h-1 ${theme === 'dark' ? 'bg-white/5' : 'bg-gray-200'} rounded-full overflow-hidden`}>
                <div className="h-full bg-gradient-to-r from-blue-600 to-purple-600 w-1/3 rounded-full animate-loading"></div>
              </div>
              <span className={`${theme === 'dark' ? 'text-white/20' : 'text-gray-400'} text-[8px] font-black uppercase tracking-[0.4em]`}>Initializing System...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // If we reach here, user is authenticated
  return (
    <div className={`min-h-screen ${theme === 'dark' ? 'bg-[#050505]' : 'bg-[#F8FAFC]'} ${theme === 'dark' ? 'text-white' : 'text-[#1E293B]'} pb-24 overflow-x-hidden selection:bg-blue-500/20 transition-colors duration-300`}>
      {/* Background Glows */}
      <div className={`fixed top-0 left-0 right-0 h-[500px] bg-gradient-to-b ${theme === 'dark' ? 'from-blue-600/20' : 'from-blue-600/10'} to-transparent pointer-events-none z-0`}></div>
      <div className={`fixed -top-24 -left-24 w-96 h-96 ${theme === 'dark' ? 'bg-purple-600/10' : 'bg-purple-600/5'} rounded-full blur-[120px] pointer-events-none z-0`}></div>
      
      {/* Header */}
      <header className={`sticky top-0 z-40 ${theme === 'dark' ? 'bg-[#050505]/60' : 'bg-white/60'} backdrop-blur-xl border-b ${theme === 'dark' ? 'border-white/5' : 'border-gray-200'} px-4 sm:px-6 py-4 sm:py-5`}>
        <div className="flex items-center justify-between max-w-lg mx-auto">
          <div className="flex items-center gap-3">
            {(navHistory.length > 0 || activeTab !== 'home' || !!selectedService || !!selectedTicket || showTicketModal) && (
              <button 
                onClick={handleBack}
                className={`p-2 rounded-xl ${theme === 'dark' ? 'bg-white/5 border-white/10 text-white/40 hover:bg-white/10' : 'bg-white border-gray-200 text-gray-400 hover:bg-gray-50'} border transition-all active:scale-90 mr-1`}
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            {user?.photo_url ? (
              <Image 
                src={user.photo_url} 
                alt="Profile" 
                width={40} 
                height={40} 
                className={`w-10 h-10 rounded-full border ${theme === 'dark' ? 'border-white/10' : 'border-gray-200'} shadow-lg`} 
              />
            ) : (
              <div className={`w-10 h-10 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg ${theme === 'dark' ? 'shadow-blue-600/20' : 'shadow-blue-600/10'}`}>
                <UserIcon className="w-5 h-5 text-white" />
              </div>
            )}
            <div>
              <h1 className={`text-base font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-[#1E293B]'} leading-none mb-1`}>
                {user?.first_name || user?.username || 'BOOSTPILOT'}
              </h1>
              <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">
                ID: {user?.telegram_id}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={toggleTheme}
              className={`p-2.5 rounded-2xl ${theme === 'dark' ? 'bg-white/5 border-white/10 text-blue-400 hover:bg-white/10' : 'bg-white border-gray-200 text-blue-600 shadow-sm hover:bg-gray-50'} border transition-all active:scale-90`}
            >
              {theme === 'dark' ? '🌙' : '☀️'}
            </button>
            <div className="flex flex-col items-end">
              <span className={`text-[9px] font-black ${theme === 'dark' ? 'text-white/30' : 'text-gray-400'} uppercase tracking-widest mb-1`}>Available Funds</span>
              <div className={`flex items-center gap-2 ${theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-200 shadow-sm'} border px-3 py-1.5 rounded-xl`}>
                <Wallet className="w-3.5 h-3.5 text-blue-400" />
                <span className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-[#1E293B]'}`}>{(() => {
                  const price = getPrice(user?.balance || 0, 'USD');
                  return `${price.currency} ${price.amount.toFixed(2)}`;
                })()}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-lg mx-auto px-4 sm:px-6 pt-6 pb-20">
        {activeTab === 'home' && (
          loading ? (
            <HomeSkeleton theme={theme} />
          ) : (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Hero Section */}
            <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 to-indigo-700 rounded-[32px] p-6 sm:p-8 shadow-2xl shadow-blue-600/20 border border-white/10">
              <div className="relative z-10 space-y-5">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
                    <span className="flex h-2 w-2 rounded-full bg-green-400 animate-pulse"></span>
                    <span className="text-[9px] font-black text-white uppercase tracking-[0.2em]">System Online</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                    Ignite Your Growth, <br/>{user?.first_name || 'Pilot'}!
                  </h2>
                </div>
                <div className="flex gap-3">
                  <button 
                    onClick={() => handleTabChange('services')}
                    className="px-6 py-3.5 bg-white text-blue-600 rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-blue-50 transition-all active:scale-95 shadow-xl"
                  >
                    Start Boosting
                  </button>
                  <button 
                    onClick={handleAddFunds}
                    className="px-6 py-3.5 bg-white/10 text-white border border-white/20 rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-white/20 transition-all active:scale-95"
                  >
                    Add Funds
                  </button>
                </div>
              </div>
              {/* Decorative Elements */}
              <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
              <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/2 w-48 h-48 bg-white/5 rounded-full blur-3xl"></div>
              <ShoppingCart className="absolute -right-4 -bottom-4 w-32 h-32 text-white/5 -rotate-12" />
            </div>

            {/* Quick Search */}
            <div className="space-y-4">
              <div className="flex justify-between items-center px-1">
                <h2 className={`text-[10px] font-black ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'} uppercase tracking-[0.3em] flex items-center gap-2`}>
                  <Search className="w-3.5 h-3.5" /> Quick Find
                </h2>
              </div>
              <div className="relative group">
                 <Search className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'} group-focus-within:text-blue-500 transition-colors`} />
                 <input 
                   type="text"
                   placeholder="Search 10,000+ services..."
                   className={`w-full ${theme === 'dark' ? 'bg-white/5 border-white/10 text-white' : 'bg-white border-gray-200 text-gray-900 shadow-sm'} rounded-2xl py-4 pl-11 pr-12 text-sm font-medium focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:${theme === 'dark' ? 'text-white/10' : 'text-gray-400'}`}
                   value={searchQuery}
                   onChange={(e) => {
                     setSearchQuery(e.target.value);
                     if (e.target.value.length > 0) {
                       handleTabChange('services');
                     }
                   }}
                 />
                 {searchQuery && (
                   <button 
                     onClick={() => {
                       setSearchQuery('');
                       triggerHaptic('light');
                     }}
                     className={`absolute right-4 top-1/2 -translate-y-1/2 p-1 rounded-full ${theme === 'dark' ? 'hover:bg-white/10 text-white/40' : 'hover:bg-gray-100 text-gray-400'} transition-all`}
                   >
                     <X className="w-4 h-4" />
                   </button>
                 )}
               </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className={`${theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20' : 'bg-white border-gray-200 hover:bg-gray-50 hover:border-gray-300 shadow-sm hover:shadow-md'} p-5 rounded-[24px] backdrop-blur-md group transition-all border hover:scale-[1.02]`}>
                <div className="flex justify-between items-start mb-2">
                  <div className="p-2 bg-blue-500/10 rounded-lg group-hover:bg-blue-500 group-hover:text-white transition-all duration-300">
                    <FileText className="w-4 h-4 text-blue-400 group-hover:text-white" />
                  </div>
                  <Badge variant="outline" className="border-blue-500/20 text-blue-400 text-[8px] font-black group-hover:border-blue-400 group-hover:text-blue-400">LIFETIME</Badge>
                </div>
                <span className={`text-[9px] font-black ${theme === 'dark' ? 'text-white/30' : 'text-gray-400'} uppercase tracking-widest block mb-1 group-hover:text-blue-400/60 transition-colors`}>Total Orders</span>
                <span className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} group-hover:text-blue-400 transition-colors`}>{Array.isArray(orders) ? orders.length : 0}</span>
              </div>
              <div className={`${theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20' : 'bg-white border-gray-200 hover:bg-gray-50 hover:border-gray-300 shadow-sm hover:shadow-md'} p-5 rounded-[24px] backdrop-blur-md group transition-all border hover:scale-[1.02]`}>
                <div className="flex justify-between items-start mb-2">
                  <div className="p-2 bg-purple-500/10 rounded-lg group-hover:bg-purple-500 group-hover:text-white transition-all duration-300">
                    <Wallet className="w-4 h-4 text-purple-400 group-hover:text-white" />
                  </div>
                  <Badge variant="outline" className="border-purple-500/20 text-purple-400 text-[8px] font-black group-hover:border-purple-400 group-hover:text-purple-400">INVESTED</Badge>
                </div>
                <span className={`text-[9px] font-black ${theme === 'dark' ? 'text-white/30' : 'text-gray-400'} uppercase tracking-widest block mb-1 group-hover:text-purple-400/60 transition-colors`}>Total Spent</span>
                <span className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} group-hover:text-purple-400 transition-colors`}>{(() => {
                  const price = getPrice(user?.spent_balance || 0, 'USD');
                  return `${price.currency} ${price.amount.toFixed(2)}`;
                })()}</span>
              </div>
            </div>

            {/* Quick Reorder */}
            {Array.isArray(orders) && orders.filter(Boolean).length > 0 && (
              <div className="space-y-4">
                <div className="flex justify-between items-center px-1">
                  <h2 className={`text-[10px] font-black ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'} uppercase tracking-[0.3em] flex items-center gap-2`}>
                    <FileText className="w-3.5 h-3.5" /> Quick Reorder
                  </h2>
                  <button onClick={() => handleTabChange('orders')} className="text-[10px] font-black text-blue-400 uppercase tracking-widest hover:underline">View All</button>
                </div>
                <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
                  {orders.filter(Boolean).slice(0, 3).map(order => (
                    <div 
                      key={order.id || Math.random()} 
                      onClick={() => {
                        if (!order) return;
                        const svc = Array.isArray(services) && services.find(s => s && s.id === order.service_id);
                        if (svc) {
                          setSelectedService(svc);
                          setOrderFormData({ 
                            link: order.link || '', 
                            quantity: order.quantity || 0, 
                            promo_code: '',
                            runs: 0,
                            interval: 0,
                            details: {}
                          });
                        }
                      }}
                      className={`${theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20' : 'bg-white border-gray-200 hover:bg-gray-50 hover:border-gray-300 shadow-sm hover:shadow-md'} p-5 rounded-[24px] transition-all border cursor-pointer group active:scale-[0.98] w-[280px] flex-shrink-0 hover:scale-[1.02]`}
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="bg-blue-600/10 text-blue-400 p-2 rounded-xl group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
                          <Plus className="w-4 h-4" />
                        </div>
                        <Badge className={`uppercase text-[8px] font-black tracking-widest px-2 py-1 rounded-lg ${
                          order.status === 'complete' ? 'bg-green-500/10 text-green-500' : 
                          'bg-blue-500/10 text-blue-500'
                        }`}>
                          {order.status || 'unknown'}
                        </Badge>
                      </div>
                      <h4 className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} line-clamp-1 uppercase mb-1`}>{order.services?.name || 'Unknown Service'}</h4>
                      <p className={`text-[10px] ${theme === 'dark' ? 'text-white/30' : 'text-gray-400'} font-bold truncate mb-4`}>{order.link || 'No link'}</p>
                      <div className={`flex items-center justify-between pt-4 border-t ${theme === 'dark' ? 'border-white/5' : 'border-gray-100'}`}>
                        <span className={`text-[10px] font-black ${theme === 'dark' ? 'text-white/60' : 'text-gray-500'}`}>{(order.quantity || 0).toLocaleString()} units</span>
                        <span className="text-xs font-black text-blue-400">{(() => {
                          const price = getPrice(order.charge || 0, 'USD');
                          return `${price.currency} ${price.amount.toFixed(2)}`;
                        })()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

              {/* Promo Codes Section */}
              {Array.isArray(promos) && promos.filter(Boolean).length > 0 && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center px-1">
                    <h2 className={`text-[10px] font-black uppercase tracking-[0.3em] flex items-center gap-2 ${
                      theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                    }`}>
                      <ShoppingCart className="w-3 h-3" /> Active Offers
                    </h2>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4">
                    {promos.filter(Boolean).map((promo, idx) => (
                      <div key={promo.code || `promo-${idx}`} className={`flex-shrink-0 w-64 border rounded-[24px] p-5 relative overflow-hidden group ${
                        theme === 'dark' 
                          ? 'bg-gradient-to-br from-blue-600/20 to-purple-600/20 border-blue-500/30' 
                          : 'bg-white border-gray-100 shadow-sm'
                      }`}>
                        <div className={`absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity ${
                          theme === 'dark' ? 'text-white' : 'text-blue-600'
                        }`}>
                          <ShoppingCart className="w-12 h-12" />
                        </div>
                        <div className="relative z-10 space-y-3">
                          <div className="flex items-center justify-between">
                            <Badge className="bg-blue-600 text-white font-black uppercase text-[8px] tracking-widest px-2 py-1 rounded-lg">
                              {promo.discount_type === 'percent' ? `${promo.value}% OFF` : `${(() => {
                                const price = getPrice(promo.value || 0, 'USD');
                                return `${price.currency}${price.amount.toFixed(2)}`;
                              })()} OFF`}
                            </Badge>
                            <span className={`text-[8px] font-black uppercase tracking-widest ${
                              theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                            }`}>Ends {promo.ends_at ? new Date(promo.ends_at).toLocaleDateString() : 'Never'}</span>
                          </div>
                          <div className="space-y-1">
                            <h3 className={`text-sm font-black uppercase tracking-tight ${
                              theme === 'dark' ? 'text-white' : 'text-gray-900'
                            }`}>Code: {promo.code || 'N/A'}</h3>
                            <p className={`text-[10px] font-bold uppercase tracking-widest ${
                              theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                            }`}>Apply at checkout</p>
                          </div>
                          <button 
                            onClick={() => {
                              if (!promo.code) return;
                              setOrderFormData(prev => ({ ...prev, promo_code: promo.code }));
                              handleTabChange('services');
                              triggerHaptic('success');
                            }}
                            className={`w-full py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 border ${
                              theme === 'dark' 
                                ? 'bg-white/10 hover:bg-white/20 border-white/10 text-white' 
                                : 'bg-gray-100 hover:bg-gray-200 border-gray-200 text-gray-700'
                            }`}
                          >
                            Use Code
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Announcements Section */}
              {Array.isArray(announcements) && announcements.filter(Boolean).length > 0 && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center px-1">
                    <h2 className={`text-[10px] font-black uppercase tracking-[0.3em] flex items-center gap-2 ${
                      theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                    }`}>
                      <Bell className="w-3 h-3" /> Latest Updates
                    </h2>
                  </div>
                  <div className="grid gap-3">
                    {announcements.filter(Boolean).slice(0, 3).map(ann => (
                      <div key={ann.id || Math.random()} className={`p-4 rounded-2xl border ${
                        ann.type === 'promotion' ? 'bg-blue-600/10 border-blue-500/20' : 
                        ann.type === 'warning' ? 'bg-amber-500/10 border-amber-500/20' :
                        theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-sm'
                      }`}>
                        <div className="flex items-center gap-2 mb-1">
                          <div className={`w-1.5 h-1.5 rounded-full ${
                            ann.type === 'promotion' ? 'bg-blue-500' : 
                            ann.type === 'warning' ? 'bg-amber-500' :
                            theme === 'dark' ? 'bg-white/40' : 'bg-blue-500/40'
                          }`} />
                          <h3 className={`text-xs font-black uppercase tracking-tight ${
                            theme === 'dark' ? 'text-white' : 'text-gray-900'
                          }`}>{ann.title || 'No Title'}</h3>
                        </div>
                        <p className={`text-[10px] leading-relaxed line-clamp-2 ${
                          theme === 'dark' ? 'text-white/40' : 'text-gray-500'
                        }`}>{ann.content || 'No Content'}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent Orders Shortcut */}
              {Array.isArray(orders) && orders.filter(Boolean).length > 0 && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center px-1">
                    <h2 className={`text-[10px] font-black ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'} uppercase tracking-[0.3em]`}>Recent Orders</h2>
                    <button onClick={() => handleTabChange('orders')} className="text-[10px] font-black text-blue-400 uppercase tracking-widest">View All</button>
                  </div>
                  <div className="space-y-3">
                    {orders.filter(Boolean).slice(0, 2).map(order => (
                      <div key={order.id || Math.random()} className={`${theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-sm'} p-4 rounded-2xl flex items-center justify-between border`}>
                        <div className="space-y-1">
                          <h4 className={`text-[11px] font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} line-clamp-1 uppercase`}>{order.services?.name || 'Unknown Service'}</h4>
                          <span className={`text-[9px] font-bold ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'} uppercase`}>{order.created_at ? new Date(order.created_at).toLocaleDateString() : 'Unknown date'}</span>
                        </div>
                        <Badge className={`uppercase text-[8px] font-black tracking-widest px-2 py-0.5 rounded-lg ${
                          order.status === 'complete' ? 'bg-green-500/10 text-green-500' : 
                          'bg-blue-500/10 text-blue-500'
                        }`}>
                          {order.status || 'unknown'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        )}

        {activeTab === 'services' && (
          loading ? (
            <ServicesSkeleton />
          ) : (
            <div className="space-y-6 sm:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Sticky Search & Sort */}
              <div className={`sticky top-[72px] z-30 -mx-4 px-4 sm:mx-0 sm:px-0 py-3 ${theme === 'dark' ? 'bg-[#050505]/80' : 'bg-[#F8FAFC]/80'} backdrop-blur-md space-y-4`}>
                <div className="flex items-center gap-3">
                  <div className="relative group flex-1">
                    <Search className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'} group-focus-within:text-blue-500 transition-colors`} />
                    <input 
                      type="text"
                      placeholder="Search services..."
                      className={`w-full ${theme === 'dark' ? 'bg-white/5 border-white/10 text-white' : 'bg-white border-gray-200 text-gray-900 shadow-sm'} rounded-2xl py-3.5 pl-11 pr-12 text-sm font-medium focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:${theme === 'dark' ? 'text-white/10' : 'text-gray-400'}`}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                      <button 
                        onClick={() => {
                          setSearchQuery('');
                          triggerHaptic('light');
                        }}
                        className={`absolute right-4 top-1/2 -translate-y-1/2 p-1 rounded-full ${theme === 'dark' ? 'hover:bg-white/10 text-white/40' : 'hover:bg-gray-100 text-gray-400'} transition-all`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setShowFavoritesOnly(!showFavoritesOnly);
                      triggerHaptic('selection');
                    }}
                    className={`p-3.5 rounded-2xl transition-all border flex items-center justify-center ${
                      showFavoritesOnly 
                        ? 'bg-red-500/10 border-red-500/20 text-red-500' 
                        : theme === 'dark' 
                          ? 'bg-white/5 border-white/10 text-white/20 hover:bg-white/10' 
                          : 'bg-white border-gray-200 text-gray-400 hover:bg-gray-50'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${showFavoritesOnly ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                    <select 
                      value={sortBy}
                      onChange={(e) => {
                        setSortBy(e.target.value as any);
                        triggerHaptic('selection');
                      }}
                      className={`bg-transparent text-[10px] font-black uppercase tracking-widest border-none focus:ring-0 ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'} cursor-pointer`}
                    >
                      <option value="default">Default Sort</option>
                      <option value="price_asc">Price Low-High</option>
                      <option value="price_desc">Price High-Low</option>
                      <option value="popularity">Popularity</option>
                      <option value="speed">Speed</option>
                    </select>
                  </div>
                  <span className={`text-[10px] font-black ${theme === 'dark' ? 'text-blue-400/40' : 'text-blue-600/40'} uppercase tracking-widest`}>
                    {sortedServices.length} Services
                  </span>
                </div>
              </div>

              {/* Platforms Grid */}
              <div className="space-y-4">
                <h2 className={`text-[10px] font-black ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'} uppercase tracking-[0.3em] px-1`}>Platforms</h2>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  <button
                    onClick={() => {
                      setSelectedPlatformId(null);
                      setSelectedCategory(null);
                      triggerHaptic('light');
                    }}
                    className={`flex flex-col items-center gap-2 p-3 rounded-2xl transition-all border ${
                      !selectedPlatformId 
                        ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20 scale-95' 
                        : theme === 'dark' 
                          ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                          : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50 shadow-sm'
                    }`}
                  >
                    <div className="text-xl">🚀</div>
                    <span className="text-[9px] font-black uppercase tracking-tight">All</span>
                  </button>
                  {[...(dbPlatforms || [])]
                    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || (a.name || '').localeCompare(b.name || ''))
                    .map(platform => (
                    <button
                      key={platform.id}
                      onClick={() => {
                        setSelectedPlatformId(platform.id);
                        setSelectedCategory(null);
                        triggerHaptic('light');
                      }}
                      className={`flex flex-col items-center gap-2 p-3 rounded-2xl transition-all border ${
                        selectedPlatformId === platform.id 
                          ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20 scale-95' 
                          : theme === 'dark' 
                            ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                            : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50 shadow-sm'
                      }`}
                    >
                      <div className="text-xl">{platform.icon || getPlatformIcon(platform.name)}</div>
                      <span className="text-[9px] font-black uppercase tracking-tight truncate w-full text-center">{platform.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Categories Pills */}
              {(selectedPlatformId || dbCategories.length > 0) && (
                <div className="space-y-4">
                  <h2 className={`text-[10px] font-black ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'} uppercase tracking-[0.3em] px-1`}>Categories</h2>
                  <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
                    <button
                      onClick={() => {
                        setSelectedCategory(null);
                        triggerHaptic('light');
                      }}
                      className={`flex-shrink-0 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all border flex items-center gap-2 ${
                        !selectedCategory 
                          ? 'bg-blue-600 border-blue-400 text-white' 
                          : theme === 'dark' 
                            ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                            : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                      }`}
                    >
                      <span>📂</span> All Categories
                    </button>
                    {[...(dbCategories || [])]
                      .filter(cat => !selectedPlatformId || cat.platform_id === selectedPlatformId)
                      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || (a.name || '').localeCompare(b.name || ''))
                      .map(cat => (
                        <button
                          key={cat.id}
                          onClick={() => {
                            setSelectedCategory(cat.name);
                            triggerHaptic('light');
                          }}
                          className={`flex-shrink-0 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all border flex items-center gap-2 ${
                            selectedCategory === cat.name 
                              ? 'bg-blue-600 border-blue-400 text-white' 
                              : theme === 'dark' 
                                ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                                : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                          }`}
                        >
                          {cat.icon && <span>{cat.icon}</span>}
                          {cat.name}
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* Enhanced Services Grid */}
              <div className="grid grid-cols-1 gap-4">
                {sortedServices.length === 0 ? (
                  <div className={`py-20 text-center space-y-4 rounded-[32px] border border-dashed ${
                    theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
                  }`}>
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
                      theme === 'dark' ? 'bg-white/5' : 'bg-white shadow-sm border border-gray-100'
                    }`}>
                      <Search className={`w-8 h-8 ${theme === 'dark' ? 'text-white/10' : 'text-gray-300'}`} />
                    </div>
                    <div className="space-y-1">
                      <p className={`text-sm font-black uppercase tracking-tight ${
                        theme === 'dark' ? 'text-white' : 'text-gray-900'
                      }`}>No Services Found</p>
                      <p className={`text-[10px] font-bold uppercase tracking-widest ${
                        theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                      }`}>Try a different search or category</p>
                    </div>
                    <button 
                      onClick={() => {
                        setSearchQuery(''); 
                        setSelectedCategory(null);
                        triggerHaptic('medium');
                      }}
                      className={`text-[10px] font-black uppercase tracking-widest hover:underline px-4 py-2 rounded-xl transition-all ${
                        theme === 'dark' ? 'text-blue-400 bg-blue-500/10 hover:bg-blue-500/20' : 'text-blue-600 bg-blue-50 hover:bg-blue-100'
                      }`}
                    >
                      Clear All Filters
                    </button>
                  </div>
                ) : (
                  sortedServices.map(service => (
                    <div 
                      key={service.id}
                      onClick={() => {
                        setSelectedService(service);
                        triggerHaptic('selection');
                      }}
                      className={`group relative p-5 rounded-[28px] active:scale-[0.98] transition-all cursor-pointer overflow-hidden border hover:scale-[1.01] hover:shadow-xl ${
                        theme === 'dark' 
                          ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20 shadow-blue-900/10' 
                          : 'bg-white border-gray-100 hover:bg-gray-50 hover:border-gray-200 shadow-sm hover:shadow-blue-600/5'
                      }`}
                    >
                      {/* Highlight Glow */}
                      <div className={`absolute top-0 right-0 w-32 h-32 blur-3xl -translate-y-1/2 translate-x-1/2 transition-colors ${
                        theme === 'dark' ? 'bg-blue-600/5 group-hover:bg-blue-600/10' : 'bg-blue-600/10 group-hover:bg-blue-600/20'
                      }`}></div>
                      
                      <div className="relative z-10 flex justify-between items-start mb-4">
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 ${
                              theme === 'dark' ? 'text-blue-400 border-blue-500/20' : 'text-blue-600 border-blue-200 bg-blue-50/50'
                            }`}>
                              {service.categories?.name || service.category || 'General'}
                            </Badge>
                            {canSeeProviders && service.providers?.name && (
                              <Badge variant="outline" className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 ${
                                theme === 'dark' ? 'text-purple-400 border-purple-500/20' : 'text-purple-600 border-purple-200 bg-purple-50/50'
                              }`}>
                                {service.providers.name}
                              </Badge>
                            )}
                            {service.eta_hint && (
                              <span className="text-[8px] font-black text-green-500/60 uppercase tracking-widest flex items-center gap-1">
                                <span className="w-1 h-1 bg-green-500 rounded-full animate-pulse"></span>
                                {service.eta_hint}
                              </span>
                            )}
                            {/* Health Badge */}
                            <div className="flex items-center gap-1.5 ml-auto">
                              {service.health_status === 'Good' && (
                                <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full ${theme === 'dark' ? 'bg-green-500/10 border-green-500/20' : 'bg-green-50 border-green-100'}`}>
                                  <div className="w-1 h-1 bg-green-500 rounded-full"></div>
                                  <span className={`text-[7px] font-black ${theme === 'dark' ? 'text-green-500' : 'text-green-600'} uppercase tracking-widest`}>Good</span>
                                </div>
                              )}
                              {service.health_status === 'Fair' && (
                                <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full ${theme === 'dark' ? 'bg-amber-500/10 border-amber-500/20' : 'bg-amber-50 border-amber-100'}`}>
                                  <div className="w-1 h-1 bg-amber-500 rounded-full"></div>
                                  <span className={`text-[7px] font-black ${theme === 'dark' ? 'text-amber-500' : 'text-amber-600'} uppercase tracking-widest`}>Fair</span>
                                </div>
                              )}
                              {service.health_status === 'Poor' && (
                                <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full ${theme === 'dark' ? 'bg-red-500/10 border-red-500/20' : 'bg-red-50 border-red-100'}`}>
                                  <div className="w-1 h-1 bg-red-500 rounded-full"></div>
                                  <span className={`text-[7px] font-black ${theme === 'dark' ? 'text-red-500' : 'text-red-600'} uppercase tracking-widest`}>Poor</span>
                                </div>
                              )}
                              {(!service.health_status || service.health_status === 'Unknown') && (
                                <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full ${theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-100'}`}>
                                  <div className={`w-1 h-1 ${theme === 'dark' ? 'bg-white/20' : 'bg-gray-300'} rounded-full`}></div>
                                  <span className={`text-[7px] font-black ${theme === 'dark' ? 'text-white/30' : 'text-gray-400'} uppercase tracking-widest`}>Unknown</span>
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {service.has_refill && (
                              <Badge className="bg-green-500/10 text-green-500 border-none text-[7px] font-black uppercase tracking-[0.2em] px-1.5 py-0.5">Refill</Badge>
                            )}
                            {service.has_cancel && (
                              <Badge className="bg-red-500/10 text-red-500 border-none text-[7px] font-black uppercase tracking-[0.2em] px-1.5 py-0.5">Cancel</Badge>
                            )}
                            {service.has_drip && (
                              <Badge className="bg-blue-500/10 text-blue-500 border-none text-[7px] font-black uppercase tracking-[0.2em] px-1.5 py-0.5">Drip</Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{getServiceIcon(service)}</span>
                            <h3 className={`font-black text-base sm:text-lg leading-tight group-hover:text-blue-400 transition-colors ${
                              theme === 'dark' ? 'text-white' : 'text-gray-900'
                            }`}>{service.name}</h3>
                          </div>
                          
                          {/* Health Metrics Tooltip (Simplified for MiniApp) */}
                            {service.health_status !== 'Unknown' && service.health_metrics && (
                              <div className="mt-1 flex items-center gap-3">
                                <span className={`text-[7px] font-black uppercase tracking-widest ${
                                  theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                                }`}>
                                  Success: {Math.round(service.health_metrics.success_rate || 0)}%
                                </span>
                                {(service.health_metrics.avg_completion_time || 0) > 0 && (
                                  <span className={`text-[7px] font-black uppercase tracking-widest ${
                                    theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                                  }`}>
                                    Avg: {Math.round(service.health_metrics.avg_completion_time)}m
                                  </span>
                                )}
                              </div>
                            )}

                          {/* Guidance Message */}
                          {service.health_status === 'Poor' && (
                            <div className={`mt-2 py-1 px-2 border rounded-lg ${
                              theme === 'dark' ? 'bg-red-500/10 border-red-500/20' : 'bg-red-50 border-red-100'
                            }`}>
                              <p className="text-[8px] font-black text-red-500 uppercase tracking-widest">
                                Warning: Frequent issues detected.
                              </p>
                            </div>
                          )}
                          {service.health_status === 'Good' && (
                            <div className={`mt-2 py-1 px-2 border rounded-lg ${
                              theme === 'dark' ? 'bg-green-500/10 border-green-500/20' : 'bg-green-50 border-green-100'
                            }`}>
                              <p className="text-[8px] font-black text-green-500 uppercase tracking-widest">
                                Reassurance: Performing reliably.
                              </p>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(service.id);
                            }}
                            className={`p-2 rounded-xl transition-all ${
                              favorites.includes(service.id)
                                ? 'text-red-500 bg-red-500/10'
                                : theme === 'dark'
                                  ? 'text-white/20 hover:text-white/40 hover:bg-white/5'
                                  : 'text-gray-300 hover:text-gray-500 hover:bg-gray-100'
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${favorites.includes(service.id) ? 'fill-current' : ''}`} />
                          </button>
                          <div className="flex flex-col items-end">
                            <span className={`text-[14px] font-black leading-none ${
                              theme === 'dark' ? 'text-white' : 'text-gray-900'
                            }`}>
                              {(() => {
                                const price = getPrice(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100)));
                                return `${price.currency} ${price.amount.toFixed(2)}`;
                              })()}
                            </span>
                            <span className={`text-[8px] font-black uppercase tracking-widest mt-1 ${
                              theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                            }`}>Per 1k</span>
                          </div>
                        </div>
                      </div>
                      
                      <p className={`relative z-10 text-[11px] leading-relaxed mb-6 line-clamp-2 font-medium ${
                        theme === 'dark' ? 'text-white/40' : 'text-gray-500'
                      }`}>
                        {service.description || "Premium quality growth service with high retention and fast delivery."}
                      </p>
                      
                      <div className={`relative z-10 flex items-center justify-between pt-5 border-t ${
                        theme === 'dark' ? 'border-white/5' : 'border-gray-100'
                      }`}>
                        <div className="flex gap-6">
                          <div className="flex flex-col">
                            <span className={`text-[8px] font-black uppercase tracking-widest mb-1 ${
                              theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                            }`}>Min Order</span>
                            <span className={`text-xs font-black ${
                              theme === 'dark' ? 'text-white/60' : 'text-gray-700'
                            }`}>{ (service.min_qty || 0).toLocaleString()}</span>
                          </div>
                          <div className="flex flex-col">
                            <span className={`text-[8px] font-black uppercase tracking-widest mb-1 ${
                              theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                            }`}>Max Order</span>
                            <span className={`text-xs font-black ${
                              theme === 'dark' ? 'text-white/60' : 'text-gray-700'
                            }`}>{ (service.max_qty || 0).toLocaleString()}</span>
                          </div>
                        </div>
                        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-all group-hover:bg-blue-600 group-hover:text-white group-hover:shadow-lg group-hover:shadow-blue-600/20 ${
                          theme === 'dark' ? 'bg-white/5 text-white/40' : 'bg-gray-100 text-gray-400'
                        }`}>
                          <Plus className="w-4 h-4" />
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}

          {activeTab === 'orders' && (
           loading ? (
             <OrdersSkeleton />
           ) : (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between px-1">
                <div className={`flex p-1 rounded-2xl border ${
                  theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-100 border-gray-200'
                }`}>
                  <button 
                    onClick={() => {
                      setHistoryView('orders');
                      triggerHaptic('light');
                    }}
                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                      historyView === 'orders' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-white/40'
                    }`}
                  >
                    Orders
                  </button>
                  <button 
                    onClick={() => {
                      setHistoryView('transactions');
                      triggerHaptic('light');
                    }}
                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                      historyView === 'transactions' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-white/40'
                    }`}
                  >
                    Wallet
                  </button>
                </div>
                
                {historyView === 'orders' && (
                  <div className="flex gap-2 overflow-x-auto no-scrollbar max-w-[50%]">
                    {['all', 'pending', 'processing', 'in_progress', 'completed', 'partial', 'canceled', 'refills'].map((f) => (
                      <button
                        key={f}
                        onClick={() => {
                          setOrderFilter(f as any);
                          triggerHaptic('light');
                        }}
                        className={`text-[8px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border transition-all whitespace-nowrap ${
                          orderFilter === f 
                            ? 'bg-blue-600 border-blue-400 text-white' 
                            : theme === 'dark' 
                              ? 'bg-white/5 border-white/10 text-white/40'
                              : 'bg-white border-gray-200 text-gray-500'
                        }`}
                      >
                        {f.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4">
                {historyView === 'orders' ? (
                  filteredOrders.length === 0 ? (
                    <div className={`py-24 text-center space-y-4 rounded-[40px] border border-dashed ${
                      theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
                    }`}>
                      <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
                        theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'
                      }`}>
                        <FileText className={`w-8 h-8 ${theme === 'dark' ? 'text-white/10' : 'text-gray-300'}`} />
                      </div>
                      <div className="space-y-1">
                        <p className={`text-sm font-black uppercase tracking-tight ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}>Empty Archives</p>
                        <p className={`text-[10px] font-bold uppercase tracking-widest ${
                          theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                        }`}>No {orderFilter !== 'all' ? orderFilter : ''} orders detected</p>
                      </div>
                    </div>
                  ) : (
                    filteredOrders.map(order => (
                      <div 
                        key={order.id} 
                        onClick={() => {
                          const svc = services.find(s => s.id === order.service_id);
                          if (svc) {
                            setSelectedService(svc);
                            setOrderFormData({ 
                              link: order.link, 
                              quantity: order.quantity, 
                              promo_code: '',
                              runs: 0,
                              interval: 0,
                              details: {}
                            });
                          }
                        }}
                        className={`group p-5 rounded-[32px] transition-all active:scale-[0.98] cursor-pointer border ${
                          theme === 'dark' 
                            ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20' 
                            : 'bg-white border-gray-100 hover:bg-gray-50 hover:border-gray-200 shadow-sm'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-5">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <span className={`text-[8px] font-black uppercase tracking-widest ${
                                theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                              }`}>#{String(order.id || '').slice(0, 8)}</span>
                              <Badge className={`
                                uppercase text-[8px] font-black tracking-widest px-2 py-0.5 rounded-md
                                ${(order.status || '').toLowerCase() === 'completed' || (order.status || '').toLowerCase() === 'complete' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                                  ['pending', 'processing', 'in_progress', 'inprogress'].includes((order.status || '').toLowerCase()) ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20' : 
                                  (order.status || '').toLowerCase() === 'partial' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
                                  'bg-red-500/10 text-red-500 border border-red-500/20'}
                              `}>
                                {order.status || 'unknown'}
                              </Badge>
                            </div>
                            <h3 className={`font-black text-sm uppercase leading-tight group-hover:text-blue-400 transition-colors ${
                              theme === 'dark' ? 'text-white' : 'text-gray-900'
                            }`}>{order.services?.name || 'Unknown Service'}</h3>
                          </div>
                          <div className="text-right">
                            <span className={`text-sm font-black ${
                              theme === 'dark' ? 'text-white' : 'text-gray-900'
                            }`}>{(() => {
                              const price = getPrice(order.charge || 0, 'USD');
                              return `${price.currency} ${price.amount.toFixed(2)}`;
                            })()}</span>
                            <span className={`text-[8px] font-black uppercase tracking-widest block mt-1 ${
                              theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                            }`}>{order.created_at ? new Date(order.created_at).toLocaleDateString() : 'N/A'}</span>
                          </div>
                        </div>
                        
                        <div className={`flex items-center justify-between pt-4 border-t ${
                          theme === 'dark' ? 'border-white/5' : 'border-gray-100'
                        }`}>
                          <div className="flex gap-4">
                            <div className="flex flex-col">
                              <span className={`text-[8px] font-black uppercase tracking-widest mb-1 ${
                                theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                              }`}>Quantity</span>
                              <span className={`text-xs font-black ${
                                theme === 'dark' ? 'text-white/60' : 'text-gray-700'
                              }`}>{ (order.quantity || 0).toLocaleString()}</span>
                            </div>
                            <div className="flex flex-col">
                              <span className={`text-[8px] font-black uppercase tracking-widest mb-1 ${
                                theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                              }`}>Type</span>
                              <span className={`text-xs font-black uppercase ${
                                theme === 'dark' ? 'text-white/60' : 'text-gray-700'
                              }`}>Growth</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )
                ) : (
                  transactions.length === 0 ? (
                    <div className={`py-24 text-center space-y-4 rounded-[40px] border border-dashed ${
                      theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
                    }`}>
                      <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
                        theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'
                      }`}>
                        <Wallet className={`w-8 h-8 ${theme === 'dark' ? 'text-white/10' : 'text-gray-300'}`} />
                      </div>
                      <div className="space-y-1">
                        <p className={`text-sm font-black uppercase tracking-tight ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}>Wallet History Empty</p>
                        <p className={`text-[10px] font-bold uppercase tracking-widest ${
                          theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                        }`}>Your financial records will appear here</p>
                      </div>
                    </div>
                  ) : (
                    transactions.map(tx => (
                      <div 
                        key={tx.id}
                        className={`p-5 rounded-[32px] border ${
                          theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-4">
                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                              tx.status === 'success' ? 'bg-green-500/10 text-green-500' : 
                              tx.status === 'pending' ? 'bg-amber-500/10 text-amber-500' : 'bg-red-500/10 text-red-500'
                            }`}>
                              {tx.type === 'add_fund' || tx.type === 'refund' ? <Plus className="w-6 h-6" /> : <Minus className="w-6 h-6" />}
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
                              <span className={`text-[10px] font-bold uppercase tracking-widest opacity-40`}>
                                {new Date(tx.created_at).toLocaleString()}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className={`text-lg font-black block ${
                              tx.type === 'add_fund' || tx.type === 'refund' ? 'text-green-500' : 'text-red-500'
                            }`}>
                              {tx.type === 'add_fund' || tx.type === 'refund' ? '+' : '-'}${Math.abs(tx.amount).toFixed(2)}
                            </span>
                            <span className={`text-[8px] font-black uppercase tracking-widest opacity-40`}>{tx.status}</span>
                          </div>
                        </div>
                        {tx.reference && (
                          <div className="flex items-center justify-between pt-4 border-t border-dashed border-white/5">
                            <span className="text-[8px] font-black uppercase tracking-widest opacity-30">Reference</span>
                            <span className="text-[8px] font-mono opacity-40">{tx.reference}</span>
                          </div>
                        )}
                      </div>
                    ))
                  )
                )}
              </div>
            </div>
          ))}

          {/* New Order Tab */}
          {activeTab === 'new_order' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-24">
              {/* Platform Selector */}
              <div className="space-y-4">
                <div className="flex items-center justify-between px-1">
                  <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] ${
                    theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                  }`}>Select Platform</h3>
                  {selectedPlatformId && (
                    <button 
                      onClick={() => {
                        setSelectedPlatformId(null);
                        setSelectedCategory(null);
                        setSelectedService(null);
                        triggerHaptic('light');
                      }}
                      className="text-[10px] font-black uppercase tracking-widest text-blue-500 hover:text-blue-400"
                    >
                      Clear All
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <button
                    onClick={() => {
                      setSelectedPlatformId(null);
                      setSelectedCategory(null);
                      setSelectedService(null);
                      triggerHaptic('selection');
                    }}
                    className={`flex flex-col items-center justify-center p-3 rounded-2xl transition-all border ${
                      !selectedPlatformId 
                        ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20' 
                        : theme === 'dark' ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50'
                    }`}
                  >
                    <span className="text-xl mb-1">🌐</span>
                    <span className="text-[8px] font-black uppercase tracking-tighter">All</span>
                  </button>
                  {dbPlatforms.map(platform => (
                    <button
                      key={platform.id}
                      onClick={() => {
                        setSelectedPlatformId(platform.id);
                        setSelectedCategory(null);
                        setSelectedService(null);
                        triggerHaptic('selection');
                      }}
                      className={`flex flex-col items-center justify-center p-3 rounded-2xl transition-all border ${
                        selectedPlatformId === platform.id 
                          ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20' 
                          : theme === 'dark' ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50'
                      }`}
                    >
                      <span className="text-xl mb-1">{getPlatformIcon(platform.name)}</span>
                      <span className="text-[8px] font-black uppercase tracking-tighter truncate w-full text-center">{platform.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Category Selector (if platform selected) */}
              {selectedPlatformId && (
                <div className="space-y-4 animate-in slide-in-from-top-4 duration-300">
                  <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 ${
                    theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                  }`}>Categories</h3>
                  <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4">
                    {Array.from(new Set(services
                      .filter(s => s.platforms?.id === selectedPlatformId)
                      .map(s => s.categories?.name || s.category || 'General')
                    )).sort().map(cat => (
                      <button
                        key={cat}
                        onClick={() => {
                          setSelectedCategory(cat);
                          setSelectedService(null);
                          triggerHaptic('selection');
                        }}
                        className={`flex-shrink-0 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border ${
                          selectedCategory === cat 
                            ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20' 
                            : theme === 'dark' ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Service Selection or List */}
              <div className="space-y-4">
                <div className="flex items-center justify-between px-1">
                  <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] ${
                    theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                  }`}>{selectedService ? 'Service Details' : 'Select Service'}</h3>
                  {!selectedService && (
                    <div className="relative w-32">
                      <Search className={`absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`} />
                      <input 
                        type="text"
                        placeholder="SEARCH..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className={`w-full pl-8 pr-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest focus:outline-none transition-all ${
                          theme === 'dark' ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10' : 'bg-white border-gray-100 text-gray-900 shadow-sm'
                        }`}
                      />
                    </div>
                  )}
                </div>

                {!selectedService ? (
                  <div className="space-y-3">
                    {sortedServices
                      .filter(s => !selectedPlatformId || s.platforms?.id === selectedPlatformId)
                      .filter(s => !selectedCategory || (s.categories?.name || s.category) === selectedCategory)
                      .slice(0, 15) // Limit initial list for performance
                      .map(service => (
                        <button
                          key={service.id}
                          onClick={() => {
                            setSelectedService(service);
                            setOrderFormData({
                              link: '',
                              quantity: service.min_qty || 0,
                              promo_code: '',
                              runs: 0,
                              interval: 0,
                              details: {}
                            });
                            triggerHaptic('medium');
                          }}
                          className={`w-full text-left p-4 rounded-[24px] border transition-all active:scale-[0.98] group ${
                            theme === 'dark' ? 'bg-white/5 border-white/5 hover:bg-white/10' : 'bg-white border-gray-100 hover:bg-gray-50 shadow-sm'
                          }`}
                        >
                          <div className="flex justify-between items-start gap-3 mb-2">
                            <span className={`text-xs font-black uppercase tracking-tight line-clamp-2 ${
                              theme === 'dark' ? 'text-white' : 'text-gray-900'
                            }`}>{service.name}</span>
                            <span className="text-xs font-black text-blue-500 whitespace-nowrap">
                              {user?.currency} {((service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100)))).toFixed(2)}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Badge variant="outline" className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 ${
                              theme === 'dark' ? 'text-white/20 border-white/10' : 'text-gray-400 border-gray-100'
                            }`}>ID: {service.id}</Badge>
                            <Badge variant="outline" className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 ${
                              theme === 'dark' ? 'text-green-400/60 border-green-500/20' : 'text-green-600 border-green-100'
                            }`}>Min: {service.min_qty}</Badge>
                            <Badge variant="outline" className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 ${
                              theme === 'dark' ? 'text-blue-400/60 border-blue-500/20' : 'text-blue-600 border-blue-100'
                            }`}>Max: {service.max_qty}</Badge>
                          </div>
                        </button>
                      ))
                    }
                  </div>
                ) : (
                  <div className={`p-6 rounded-[32px] border space-y-6 animate-in zoom-in-95 duration-300 ${
                    theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-xl'
                  }`}>
                    <div className="flex justify-between items-start">
                      <div className="space-y-1">
                        <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">{selectedService.platforms?.name}</span>
                        <h4 className={`text-lg font-black uppercase tracking-tight leading-tight ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}>{selectedService.name}</h4>
                      </div>
                      <button 
                        onClick={() => setSelectedService(null)}
                        className={`p-2 rounded-xl transition-all ${theme === 'dark' ? 'bg-white/5 text-white/40' : 'bg-gray-100 text-gray-400'}`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'}`}>
                        <span className="text-[8px] font-black text-gray-500 uppercase tracking-widest block mb-1">Rate per 1k</span>
                        <span className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                          {user?.currency} {((selectedService.rate_per_1000_base * (1 + (getEffectiveMarkup(selectedService) / 100)))).toFixed(2)}
                        </span>
                      </div>
                      <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'}`}>
                        <span className="text-[8px] font-black text-gray-500 uppercase tracking-widest block mb-1">Avg. Time</span>
                        <span className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{selectedService.eta_hint || 'Instant'}</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest px-1">Description</span>
                      <p className={`text-[11px] font-bold leading-relaxed px-1 ${theme === 'dark' ? 'text-white/60' : 'text-gray-600'}`}>
                        {selectedService.description || 'No description available for this service.'}
                      </p>
                    </div>

                    {/* Order Form */}
                    <div className="space-y-6 pt-4 border-t border-dashed border-white/10">
                      <div className="space-y-3">
                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest px-1">Target Link</label>
                        <input 
                          type="text"
                          placeholder="https://..."
                          value={orderFormData.link}
                          onChange={(e) => setOrderFormData(prev => ({ ...prev, link: e.target.value }))}
                          className={`w-full px-5 py-4 rounded-2xl text-sm font-black focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all ${
                            theme === 'dark' ? 'bg-white/5 border-white/10 text-white placeholder:text-white/10' : 'bg-gray-50 border-gray-200 text-gray-900'
                          }`}
                        />
                      </div>

                      <div className="space-y-3">
                        <div className="flex justify-between px-1">
                          <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Quantity</label>
                          <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">
                            Min: {selectedService.min_qty} / Max: {selectedService.max_qty}
                          </span>
                        </div>
                        <input 
                          type="number"
                          placeholder={`${selectedService.min_qty}+`}
                          value={orderFormData.quantity || ''}
                          onChange={(e) => setOrderFormData(prev => ({ ...prev, quantity: parseInt(e.target.value) || 0 }))}
                          className={`w-full px-5 py-4 rounded-2xl text-sm font-black focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all ${
                            theme === 'dark' ? 'bg-white/5 border-white/10 text-white placeholder:text-white/10' : 'bg-gray-50 border-gray-200 text-gray-900'
                          }`}
                        />
                      </div>

                      <div className={`p-6 rounded-3xl space-y-4 ${
                        theme === 'dark' ? 'bg-blue-600/10' : 'bg-blue-50'
                      }`}>
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Total Charge</span>
                          <span className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                            {user?.currency} {calculatedCost.toFixed(3)}
                          </span>
                        </div>
                      </div>

                      <button 
                        onClick={() => handlePlaceOrder()}
                        disabled={!canPlaceOrder || isOrdering}
                        className="w-full py-5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black uppercase tracking-[0.3em] rounded-2xl shadow-xl shadow-blue-600/30 border border-white/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:grayscale"
                      >
                        {isOrdering ? 'PROCESSING...' : 'PLACE ORDER'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'support' && (
           loading ? (
             <SupportSkeleton />
           ) : (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between px-1">
                <div className="space-y-1">
                  <h2 className={`text-[10px] font-black uppercase tracking-[0.3em] flex items-center gap-2 ${
                    theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                  }`}>
                    <LifeBuoy className="w-3.5 h-3.5" /> Support Center
                  </h2>
                  <p className={`text-[9px] font-bold uppercase tracking-widest ${
                    theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                  }`}>Active Tickets: {tickets.length}</p>
                </div>
                <button 
                  onClick={() => {
                    triggerHaptic('light');
                    setShowTicketModal(true);
                  }}
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-white shadow-xl shadow-blue-600/20 transition-all active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" /> New Ticket
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {tickets.length === 0 ? (
                  <div className={`py-20 text-center space-y-4 rounded-[32px] border border-dashed ${
                    theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
                  }`}>
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
                      theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'
                    }`}>
                      <MessageSquare className={`w-8 h-8 ${theme === 'dark' ? 'text-white/10' : 'text-gray-300'}`} />
                    </div>
                    <div className="space-y-1">
                      <p className={`text-sm font-black uppercase tracking-tight ${
                        theme === 'dark' ? 'text-white' : 'text-gray-900'
                      }`}>No Tickets Yet</p>
                      <p className={`text-[10px] font-bold uppercase tracking-widest ${
                        theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                      }`}>Need help? We&apos;re here for you.</p>
                    </div>
                    <button 
                      onClick={() => setShowTicketModal(true)}
                      className="text-xs font-black text-blue-400 uppercase tracking-widest hover:underline"
                    >
                      Create Your First Ticket
                    </button>
                  </div>
                ) : (
                  (Array.isArray(tickets) ? tickets : []).map(ticket => (
                    <div 
                      key={ticket.id || Math.random().toString()} 
                      onClick={() => {
                        triggerHaptic('medium');
                        setSelectedTicket(ticket);
                      }}
                      className={`group p-5 rounded-[32px] transition-all active:scale-[0.98] cursor-pointer border ${
                        theme === 'dark' 
                          ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20' 
                          : 'bg-white border-gray-100 hover:bg-gray-50 hover:border-gray-200 shadow-sm'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md ${
                              theme === 'dark' ? 'text-blue-400 bg-blue-400/10' : 'text-blue-600 bg-blue-50 border border-blue-100'
                            }`}>{ticket.category}</span>
                            <Badge className={`
                              uppercase text-[8px] font-black tracking-widest px-2 py-0.5 rounded-md
                              ${ticket.status === 'open' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                                ticket.status === 'pending' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' : 
                                theme === 'dark' ? 'bg-white/10 text-white/40 border border-white/10' : 'bg-gray-100 text-gray-500 border border-gray-200'}
                            `}>
                              {ticket.status}
                            </Badge>
                          </div>
                          <h3 className={`font-black text-sm uppercase leading-tight group-hover:text-blue-400 transition-colors line-clamp-1 ${
                            theme === 'dark' ? 'text-white' : 'text-gray-900'
                          }`}>{ticket.subject}</h3>
                        </div>
                        <div className={`p-2 rounded-xl transition-all group-hover:text-blue-400 group-hover:bg-blue-400/10 ${
                          theme === 'dark' ? 'bg-white/5 text-white/20' : 'bg-gray-100 text-gray-400'
                        }`}>
                          <ChevronRight className="w-4 h-4" />
                        </div>
                      </div>
                      
                      <div className={`flex items-center justify-between pt-4 border-t ${
                        theme === 'dark' ? 'border-white/5' : 'border-gray-100'
                      }`}>
                        <div className={`flex items-center gap-2 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>
                          <History className="w-3 h-3" />
                          <span className="text-[9px] font-black uppercase tracking-widest">{ticket.created_at ? new Date(ticket.created_at).toLocaleDateString() : 'N/A'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex -space-x-2">
                            {(ticket.ticket_messages || []).slice(0, 3).map((_, i) => (
                              <div key={i} className={`w-5 h-5 rounded-full border-2 flex items-center justify-center bg-gradient-to-tr from-blue-600 to-purple-600 ${
                                theme === 'dark' ? 'border-[#0A0A0A]' : 'border-white'
                              }`}>
                                <UserIcon className="w-2 h-2 text-white" />
                              </div>
                            ))}
                          </div>
                          <span className={`text-[9px] font-black uppercase tracking-widest ${
                            theme === 'dark' ? 'text-white/40' : 'text-gray-500'
                          }`}>{ticket.ticket_messages?.length || 0} messages</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}

          {activeTab === 'add_funds' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
              <div className="text-center space-y-2 pt-4">
                <div className={`w-20 h-20 mx-auto rounded-[32px] flex items-center justify-center mb-4 ${
                  theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'
                }`}>
                  <Wallet className="w-10 h-10" />
                </div>
                <h2 className={`text-3xl font-black uppercase tracking-tight ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>Add Funds</h2>
                <p className={`text-[10px] font-black uppercase tracking-[0.3em] ${
                  theme === 'dark' ? 'text-white/30' : 'text-gray-400'
                }`}>Instant USD Funding via Crypto</p>
              </div>

              <div className={`p-8 rounded-[40px] border backdrop-blur-md space-y-8 ${
                theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-xl shadow-blue-900/5'
              }`}>
                {/* Amount Selection */}
                <div className="space-y-4">
                  <label className={`text-[10px] font-black uppercase tracking-widest px-1 ${
                    theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                  }`}>Deposit Amount (USD)</label>
                  <div className="grid grid-cols-3 gap-3">
                    {[10, 20, 50, 100, 200, 500].map(amt => (
                      <button
                        key={amt}
                        onClick={() => {
                          setPaymentAmount(amt);
                          triggerHaptic('selection');
                        }}
                        className={`py-3 rounded-2xl text-xs font-black transition-all border ${
                          paymentAmount === amt
                            ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20'
                            : theme === 'dark' ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' : 'bg-gray-50 border-gray-100 text-gray-500'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                  <div className="relative group">
                    <span className="absolute left-5 top-1/2 -translate-y-1/2 text-sm font-black text-blue-500">$</span>
                    <input 
                      type="number"
                      value={paymentAmount || ''}
                      onChange={(e) => setPaymentAmount(parseFloat(e.target.value) || 0)}
                      placeholder="Custom amount..."
                      className={`w-full pl-10 pr-6 py-5 rounded-2xl text-sm font-black focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all ${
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
              </div>

              {/* Transaction History (Small preview) */}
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
                            {tx.type === 'add_fund' || tx.type === 'refund' ? '+' : '-'}${Math.abs(tx.amount).toFixed(2)}
                          </span>
                          <span className={`text-[8px] font-black uppercase tracking-widest opacity-40`}>{tx.status}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'account' && (
          loading ? (
            <AccountSkeleton theme={theme} />
          ) : (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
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
                    return `${price.currency} ${price.amount.toFixed(2)}`;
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
                    return `${price.currency} ${price.amount.toFixed(2)}`;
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
                        }`}>{(tickets || []).length} Active tickets</span>
                      </div>
                    </div>
                    <ChevronRight className={`w-5 h-5 transition-colors ${theme === 'dark' ? 'text-white/10 group-hover:text-white/40' : 'text-gray-200 group-hover:text-gray-400'}`} />
                  </button>

                  <button 
                    onClick={() => handleTabChange('orders')}
                    className={`flex items-center justify-between w-full p-5 rounded-[24px] transition-all active:scale-[0.98] group border ${
                      theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/10' : 'bg-white border-gray-100 hover:bg-gray-50 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                        theme === 'dark' ? 'bg-amber-500/10 text-amber-500 group-hover:bg-amber-600 group-hover:text-white' : 'bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white'
                      }`}>
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="text-left">
                        <span className={`text-sm font-black uppercase tracking-tight block ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}>Order History</span>
                        <span className={`text-[10px] font-bold uppercase tracking-widest ${
                          theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                        }`}>{(orders || []).length} Total orders</span>
                      </div>
                    </div>
                    <ChevronRight className={`w-5 h-5 transition-colors ${theme === 'dark' ? 'text-white/10 group-hover:text-white/40' : 'text-gray-200 group-hover:text-gray-400'}`} />
                  </button>
                </div>
              </div>

              <div className="pt-4 text-center">
                <p className={`text-[8px] font-black uppercase tracking-[0.4em] ${
                  theme === 'dark' ? 'text-white/10' : 'text-gray-300'
                }`}>BoostPilot v2.0.0 • Mobile First Experience</p>
              </div>
            </div>
          )
        )}
      </main>

      {/* Bottom Navigation */}
        <nav className="fixed bottom-0 left-0 right-0 z-50 px-4 pb-6 max-w-lg mx-auto">
          <div className={`${
            theme === 'dark' 
              ? 'bg-[#0A0A0A]/95 border-white/5 shadow-black/40' 
              : 'bg-white/95 border-gray-100 shadow-blue-900/5'
          } backdrop-blur-xl border rounded-[28px] p-1.5 flex items-center justify-between shadow-2xl transition-all duration-500`}>
            
            <NavItem 
              id="home" 
              label="Home" 
              icon={Home} 
              isActive={activeTab === 'home'} 
              onClick={handleTabChange} 
              theme={theme} 
            />
            
            <NavItem 
              id="services" 
              label="Services" 
              icon={ShoppingCart} 
              isActive={activeTab === 'services'} 
              onClick={handleTabChange} 
              theme={theme} 
            />

            <NavItem 
              id="new_order" 
              label="New Order" 
              icon={Plus} 
              isActive={activeTab === 'new_order'} 
              onClick={handleTabChange} 
              theme={theme} 
            />

            <NavItem 
              id="orders" 
              label="Orders" 
              icon={FileText} 
              isActive={activeTab === 'orders'} 
              onClick={handleTabChange} 
              theme={theme} 
            />

            <NavItem 
              id="support" 
              label="Support" 
              icon={LifeBuoy} 
              isActive={activeTab === 'support'} 
              onClick={handleTabChange} 
              theme={theme} 
            />

            <NavItem 
              id="account" 
              label="Account" 
              icon={UserIcon} 
              isActive={activeTab === 'account'} 
              onClick={handleTabChange} 
              theme={theme} 
            />
          </div>
        </nav>

      {/* Order Modal */}
      {selectedService && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center">
          <div 
            className={`absolute inset-0 backdrop-blur-md animate-in fade-in duration-300 ${
              theme === 'dark' ? 'bg-[#050505]/80' : 'bg-gray-900/40'
            }`} 
            onClick={() => {
              setSelectedService(null);
              triggerHaptic('light');
            }}
          ></div>
          <div className={`relative w-full max-w-lg border-t rounded-t-[40px] p-6 sm:p-10 animate-in slide-in-from-bottom duration-500 shadow-2xl max-h-[95vh] overflow-y-auto no-scrollbar ${
            theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-200'
          }`}>
            <div className={`w-12 h-1.5 rounded-full mx-auto mb-8 ${
              theme === 'dark' ? 'bg-white/10' : 'bg-gray-200'
            }`}></div>
            
            <div className="flex justify-between items-start mb-8">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className={`text-[10px] font-black uppercase tracking-[0.2em] px-2.5 py-1 ${
                    theme === 'dark' ? 'text-blue-400 border-blue-500/20' : 'text-blue-600 border-blue-200 bg-blue-50/50'
                  }`}>
                    {selectedService.category}
                  </Badge>
                  {selectedService.eta_hint && (
                    <span className="text-[10px] font-black text-green-500 uppercase tracking-widest flex items-center gap-1.5 bg-green-500/10 px-2.5 py-1 rounded-lg">
                      <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                      {selectedService.eta_hint}
                    </span>
                  )}
                </div>
                <h2 className={`text-2xl sm:text-3xl font-black leading-tight tracking-tight uppercase flex items-center gap-3 ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>
                  <span className="text-3xl sm:text-4xl flex-shrink-0">{getServiceIcon(selectedService)}</span>
                  <span className="truncate">{selectedService.name}</span>
                </h2>
              </div>
              <button 
                onClick={() => {
                  setSelectedService(null);
                  triggerHaptic('light');
                }} 
                className={`p-3 rounded-2xl transition-all active:scale-90 ${
                  theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-white/40' : 'bg-gray-100 hover:bg-gray-200 text-gray-500'
                }`}
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className={`border rounded-3xl p-5 mb-8 ${
              theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
            }`}>
              <p className={`text-xs font-bold leading-relaxed uppercase tracking-tight ${
                theme === 'dark' ? 'text-white/40' : 'text-gray-500'
              }`}>
                {selectedService.description || "Premium quality service with high retention and fast delivery. Guaranteed results for your profile growth."}
              </p>
            </div>

            <form onSubmit={handlePlaceOrder} className="space-y-6">
              {/* Dynamic Fields */}
              {(() => {
                const serviceType = selectedService.type || 'Default';
                const fields = SERVICE_TYPE_FIELDS[serviceType] || SERVICE_TYPE_FIELDS['Default'];
                
                // Also add extra_parameters if they exist and are not already in fields
                const extraFields = Object.keys(selectedService.extra_parameters || {}).map(key => ({
                  label: selectedService.field_labels?.[key] || key.charAt(0).toUpperCase() + key.slice(1).replace('_', ' '),
                  key: key,
                  type: 'text', // Default to text for extra params
                  placeholder: selectedService.field_descriptions?.[key] || `Enter ${key}`
                })).filter(ef => !fields.find(f => f.key === ef.key));

                const allFields = [...fields, ...extraFields];

                return allFields.map((field) => {
                  const isMainField = ['link', 'quantity', 'username', 'min', 'max', 'promo_code'].includes(field.key);
                  
                  const value = isMainField && field.key !== 'promo_code' 
                    ? (orderFormData as any)[field.key] 
                    : orderFormData.details[field.key] || '';

                  const onChange = (val: any) => {
                    if (isMainField && field.key !== 'promo_code') {
                      setOrderFormData({ ...orderFormData, [field.key]: val });
                    } else {
                      setOrderFormData({ 
                        ...orderFormData, 
                        details: { ...orderFormData.details, [field.key]: val } 
                      });
                    }
                  };

                  if (field.key === 'quantity') {
                    return (
                      <div key={field.key} className="space-y-3">
                        <div className="flex justify-between items-center px-1">
                          <label className={`text-[10px] font-black uppercase tracking-[0.3em] flex items-center gap-2 ${
                            theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                          }`}>
                            <Plus className="w-3.5 h-3.5" /> {field.label}
                          </label>
                          <span className={`text-[9px] font-black uppercase tracking-widest ${
                            theme === 'dark' ? 'text-blue-400/40' : 'text-blue-500/60'
                          }`}>
                            Min: {selectedService.min_qty.toLocaleString()}
                          </span>
                        </div>
                        <input
                          required
                          type="number"
                          min={selectedService.min_qty}
                          max={selectedService.max_qty}
                          placeholder={`e.g. ${selectedService.min_qty}`}
                          className={`w-full px-6 py-5 rounded-[24px] text-sm font-black focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all ${
                            theme === 'dark' 
                              ? 'bg-white/5 border-white/10 text-white placeholder:text-white/5' 
                              : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-200 shadow-sm'
                          }`}
                          value={orderFormData.quantity || ''}
                          onChange={(e) => setOrderFormData({ ...orderFormData, quantity: parseInt(e.target.value) || 0 })}
                        />
                      </div>
                    );
                  }

                  return (
                    <div key={field.key} className="space-y-3">
                      <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 flex items-center gap-2 ${
                        theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                      }`}>
                        {field.key === 'link' ? <ExternalLink className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />} {field.label}
                      </label>
                      {field.type === 'textarea' ? (
                        <textarea
                          required={selectedService.required_fields?.includes(field.key)}
                          placeholder={field.placeholder}
                          className={`w-full px-6 py-5 rounded-[24px] text-sm font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all min-h-[120px] resize-none ${
                            theme === 'dark' 
                              ? 'bg-white/5 border-white/10 text-white placeholder:text-white/5' 
                              : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-200 shadow-sm'
                          }`}
                          value={value}
                          onChange={(e) => onChange(e.target.value)}
                        />
                      ) : field.type === 'select' ? (
                        <select
                          required={selectedService.required_fields?.includes(field.key)}
                          className={`w-full px-6 py-5 rounded-[24px] text-sm font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all appearance-none ${
                            theme === 'dark' 
                              ? 'bg-white/5 border-white/10 text-white' 
                              : 'bg-white border-gray-200 text-gray-900 shadow-sm'
                          }`}
                          value={value}
                          onChange={(e) => onChange(e.target.value)}
                        >
                          <option value="" className={theme === 'dark' ? 'bg-[#1A1A1A]' : 'bg-white'}>Select {field.label}</option>
                          {Array.isArray((field as any).options) && (field as any).options.map((opt: string) => (
                            <option key={opt} value={opt} className={theme === 'dark' ? 'bg-[#1A1A1A]' : 'bg-white'}>{opt}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          required={selectedService.required_fields?.includes(field.key) || field.key === 'link'}
                          type={field.type}
                          placeholder={field.placeholder}
                          className={`w-full px-6 py-5 rounded-[24px] text-sm font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all ${
                            theme === 'dark' 
                              ? 'bg-white/5 border-white/10 text-white placeholder:text-white/5' 
                              : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-200 shadow-sm'
                          }`}
                          value={value}
                          onChange={(e) => onChange(field.type === 'number' ? parseInt(e.target.value) || 0 : e.target.value)}
                        />
                      )}
                      {selectedService.field_descriptions?.[field.key] && (
                        <p className={`text-[9px] font-medium px-4 ${
                          theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                        }`}>
                          {selectedService.field_descriptions?.[field.key]}
                        </p>
                      )}
                    </div>
                  );
                });
              })()}

              <div className="space-y-3">
                <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 flex items-center gap-2 ${
                  theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                }`}>
                  <Ticket className="w-3.5 h-3.5" /> Promo Code
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="OPTIONAL"
                    className={`w-full px-6 py-5 rounded-[24px] text-sm font-black focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all uppercase ${
                      theme === 'dark' 
                        ? 'bg-white/5 border-white/10 text-white placeholder:text-white/5' 
                        : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-200 shadow-sm'
                    }`}
                    value={orderFormData.promo_code}
                    onChange={(e) => {
                      setOrderFormData({ ...orderFormData, promo_code: e.target.value.toUpperCase() });
                      if (appliedPromo) setAppliedPromo(null);
                    }}
                  />
                  {orderFormData.promo_code && !appliedPromo && (
                    <button
                      onClick={handleApplyPromo}
                      disabled={isValidatingPromo}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                        isValidatingPromo 
                          ? 'opacity-50 cursor-not-allowed' 
                          : 'hover:scale-105 active:scale-95'
                      } ${
                        theme === 'dark' ? 'bg-blue-500 text-white' : 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                      }`}
                    >
                      {isValidatingPromo ? '...' : 'Apply'}
                    </button>
                  )}
                  {appliedPromo && appliedPromo.code === orderFormData.promo_code && (
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                      <span className="text-[10px] font-black text-green-500 uppercase">Applied</span>
                      <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                    </div>
                  )}
                </div>
              </div>

              {/* Drip Feed Section */}
              {selectedService.has_drip && (
                <div className={`p-5 border rounded-3xl space-y-4 animate-in slide-in-from-top-4 duration-500 ${
                  theme === 'dark' ? 'bg-blue-500/5 border-blue-500/10' : 'bg-blue-50 border-blue-100'
                }`}>
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse"></div>
                    <span className="text-[10px] font-black text-blue-500 uppercase tracking-[0.3em]">Drip-Feed Options</span>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 flex items-center gap-2 ${
                        theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                      }`}>
                        <RefreshCcw className="w-3.5 h-3.5" /> Runs
                      </label>
                      <input
                        type="number"
                        min="2"
                        placeholder="2+"
                        className={`w-full px-6 py-5 rounded-[24px] text-sm font-black focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all ${
                          theme === 'dark' 
                            ? 'bg-white/5 border-white/10 text-white placeholder:text-white/5' 
                            : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-200 shadow-sm'
                        }`}
                        value={orderFormData.runs || ''}
                        onChange={(e) => setOrderFormData({ ...orderFormData, runs: parseInt(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="space-y-3">
                      <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 flex items-center gap-2 ${
                        theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                      }`}>
                        <Clock className="w-3.5 h-3.5" /> Interval (min)
                      </label>
                      <input
                        type="number"
                        min="1"
                        placeholder="Minutes"
                        className={`w-full px-6 py-5 rounded-[24px] text-sm font-black focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all ${
                          theme === 'dark' 
                            ? 'bg-white/5 border-white/10 text-white placeholder:text-white/5' 
                            : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-200 shadow-sm'
                        }`}
                        value={orderFormData.interval || ''}
                        onChange={(e) => setOrderFormData({ ...orderFormData, interval: parseInt(e.target.value) || 0 })}
                      />
                    </div>
                  </div>
                  <p className={`text-[9px] font-bold uppercase leading-relaxed px-1 ${
                    theme === 'dark' ? 'text-white/30' : 'text-gray-400'
                  }`}>
                    * Total Quantity: {(orderFormData.runs || 1) * (orderFormData.quantity || 0)}
                  </p>
                </div>
              )}

              <div className={`border p-6 rounded-[32px] space-y-4 ${
                theme === 'dark' ? 'bg-gradient-to-br from-blue-600/10 to-purple-600/10 border-white/5' : 'bg-gray-50 border-gray-200 shadow-sm'
              }`}>
                <div className="flex justify-between items-center">
                  <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${
                    theme === 'dark' ? 'text-white/30' : 'text-gray-400'
                  }`}>Service Rate</span>
                  <span className={`text-xs font-black ${theme === 'dark' ? 'text-white/60' : 'text-gray-600'}`}>
                    {(() => {
                      const price = getPrice(selectedService.rate_per_1000_base * (1 + (getEffectiveMarkup(selectedService) / 100)));
                      return `${price.currency} ${price.amount.toFixed(2)}`;
                    })()} / 1k
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${
                    theme === 'dark' ? 'text-white/30' : 'text-gray-400'
                  }`}>Your Balance</span>
                  <span className="text-xs font-black text-blue-500">{(() => {
                    const price = getPrice(user?.balance || 0, 'USD');
                    return `${price.currency} ${price.amount.toFixed(2)}`;
                  })()}</span>
                </div>
                <div className={`pt-4 border-t flex justify-between items-end ${
                  theme === 'dark' ? 'border-white/5' : 'border-gray-100'
                }`}>
                  <div>
                    <span className={`text-[10px] font-black uppercase tracking-[0.3em] block mb-1 ${
                      theme === 'dark' ? 'text-white' : 'text-gray-900'
                    }`}>Total Payable</span>
                    <span className={`text-3xl font-black tracking-tighter ${
                      theme === 'dark' ? 'text-white' : 'text-gray-900'
                    }`}>
                      {user?.currency} {calculatedCost.toFixed(3)}
                    </span>
                  </div>
                  {orderFormData.quantity > 0 && (
                    <div className="text-right">
                      <span className={`text-[9px] font-black uppercase tracking-widest block mb-1 ${
                        theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                      }`}>After Purchase</span>
                      <span className={`text-xs font-black ${(() => {
                        const balanceInCurrency = getPrice(user?.balance || 0, 'USD').amount;
                        return balanceInCurrency >= calculatedCost ? 'text-green-500' : 'text-red-500';
                      })()}`}>
                        {user?.currency} {( (() => {
                          const balanceInCurrency = getPrice(user?.balance || 0, 'USD').amount;
                          return balanceInCurrency - calculatedCost;
                        })()).toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={!canPlaceOrder}
                className="w-full py-6 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black uppercase tracking-[0.3em] rounded-[24px] shadow-2xl shadow-blue-600/30 border border-white/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100 disabled:grayscale"
              >
                {isOrdering ? (
                  <div className="flex items-center justify-center gap-3">
                    <div className="w-5 h-5 border-3 border-white/20 border-t-white rounded-full animate-spin" />
                    <span className="text-sm">Processing Transaction...</span>
                  </div>
                ) : (
                  <span className="text-sm">Confirm & Initialize</span>
                )}
              </button>
              
              {!canPlaceOrder && orderFormData.quantity > 0 && user && user.balance < calculatedCost && (
                <p className="text-center text-[10px] font-black text-red-500 uppercase tracking-widest animate-pulse">
                  Insufficient Balance - Please Add Funds
                </p>
              )}
            </form>
          </div>
        </div>
      )}

        {/* Create Ticket Modal */}
        {showTicketModal && (
          <div className="fixed inset-0 z-[100] flex items-end justify-center">
            <div 
              className={`absolute inset-0 backdrop-blur-md animate-in fade-in duration-300 ${
                theme === 'dark' ? 'bg-[#050505]/80' : 'bg-gray-900/40'
              }`} 
              onClick={() => {
                setShowTicketModal(false);
                triggerHaptic('light');
              }}
            ></div>
            <div className={`relative w-full max-w-lg border-t rounded-t-[40px] p-6 sm:p-10 animate-in slide-in-from-bottom duration-500 shadow-2xl max-h-[95vh] overflow-y-auto no-scrollbar ${
              theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-200'
            }`}>
              <div className={`w-12 h-1.5 rounded-full mx-auto mb-8 ${
                theme === 'dark' ? 'bg-white/10' : 'bg-gray-200'
              }`}></div>
              
              <div className="flex justify-between items-start mb-8">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={`text-[10px] font-black uppercase tracking-[0.2em] px-2.5 py-1 ${
                      theme === 'dark' ? 'text-blue-400 border-blue-500/20' : 'text-blue-600 border-blue-200 bg-blue-50/50'
                    }`}>
                      Support Request
                    </Badge>
                  </div>
                  <h2 className={`text-2xl sm:text-3xl font-black leading-tight tracking-tight uppercase ${
                    theme === 'dark' ? 'text-white' : 'text-gray-900'
                  }`}>Create Ticket</h2>
                  <p className={`text-[10px] font-bold uppercase tracking-widest ${
                    theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                  }`}>Our team typically responds within 2-4 hours</p>
                </div>
                <button 
                  onClick={() => {
                    setShowTicketModal(false);
                    triggerHaptic('light');
                  }} 
                  className={`p-3 rounded-2xl transition-all active:scale-90 ${
                    theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-white/40' : 'bg-gray-100 hover:bg-gray-200 text-gray-500'
                  }`}
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleCreateTicket} className="space-y-6">
                <div className="space-y-3">
                  <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 flex items-center gap-2 ${
                    theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                  }`}>
                    <MessageSquare className="w-3.5 h-3.5" /> Subject
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="E.G. ORDER #12345 NOT DELIVERED"
                    className={`w-full px-6 py-5 rounded-[24px] text-sm font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all uppercase ${
                      theme === 'dark' 
                        ? 'bg-white/5 border-white/10 text-white placeholder:text-white/5' 
                        : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-200 shadow-sm'
                    }`}
                    value={ticketFormData.subject}
                    onChange={(e) => setTicketFormData({ ...ticketFormData, subject: e.target.value })}
                  />
                </div>

                <div className="space-y-3">
                  <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 flex items-center gap-2 ${
                    theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                  }`}>
                    <FileText className="w-3.5 h-3.5" /> Category
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {['general', 'order', 'payment', 'service'].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setTicketFormData({ ...ticketFormData, category: cat });
                          triggerHaptic('selection');
                        }}
                        className={`py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest border transition-all ${
                          ticketFormData.category === cat 
                            ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20' 
                            : theme === 'dark'
                              ? 'bg-white/5 border-white/10 text-white/40 hover:bg-white/10'
                              : 'bg-white border-gray-200 text-gray-400 hover:bg-gray-50 shadow-sm'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 flex items-center gap-2 ${
                    theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                  }`}>
                    <MessageSquare className="w-3.5 h-3.5" /> Message
                  </label>
                  <textarea
                    required
                    rows={4}
                    placeholder="DESCRIBE YOUR ISSUE IN DETAIL..."
                    className={`w-full px-6 py-5 rounded-[24px] text-sm font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all resize-none uppercase ${
                      theme === 'dark' 
                        ? 'bg-white/5 border-white/10 text-white placeholder:text-white/5' 
                        : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-200 shadow-sm'
                    }`}
                    value={ticketFormData.message}
                    onChange={(e) => setTicketFormData({ ...ticketFormData, message: e.target.value })}
                  />
                </div>

                <button
                  type="submit"
                  disabled={isCreatingTicket}
                  onClick={() => triggerHaptic('success')}
                  className="w-full py-6 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black uppercase tracking-[0.3em] rounded-[24px] shadow-2xl shadow-blue-600/30 border border-white/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100"
                >
                  {isCreatingTicket ? (
                    <div className="flex items-center justify-center gap-3">
                      <div className="w-5 h-5 border-3 border-white/20 border-t-white rounded-full animate-spin" />
                      <span className="text-sm">Submitting...</span>
                    </div>
                  ) : (
                    <span className="text-sm">Initialize Ticket</span>
                  )}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Ticket Detail Modal */}
        {selectedTicket && (
          <div className="fixed inset-0 z-[100] flex items-end justify-center">
            <div 
              className={`absolute inset-0 backdrop-blur-md animate-in fade-in duration-300 ${
                theme === 'dark' ? 'bg-[#050505]/80' : 'bg-gray-900/40'
              }`} 
              onClick={() => {
                setSelectedTicket(null);
                triggerHaptic('light');
              }}
            ></div>
            <div className={`relative w-full max-w-lg border-t rounded-t-[40px] flex flex-col animate-in slide-in-from-bottom duration-500 shadow-2xl max-h-[95vh] ${
              theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-200'
            }`}>
              <div className={`w-12 h-1.5 rounded-full mx-auto my-4 flex-shrink-0 ${
                theme === 'dark' ? 'bg-white/10' : 'bg-gray-200'
              }`}></div>
              
              <div className={`p-6 sm:p-8 border-b flex justify-between items-center ${
                theme === 'dark' ? 'border-white/5' : 'border-gray-100'
              }`}>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md ${
                      theme === 'dark' ? 'text-blue-400 bg-blue-400/10' : 'text-blue-600 bg-blue-50'
                    }`}>{selectedTicket.category}</span>
                    <Badge className={`
                      uppercase text-[8px] font-black tracking-widest px-2 py-0.5 rounded-md
                      ${selectedTicket.status === 'open' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                        selectedTicket.status === 'pending' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' : 
                        theme === 'dark' ? 'bg-white/10 text-white/40 border border-white/10' : 'bg-gray-100 text-gray-400 border border-gray-200'}
                    `}>
                      {selectedTicket.status}
                    </Badge>
                  </div>
                  <h3 className={`text-lg font-black uppercase tracking-tight leading-tight ${
                    theme === 'dark' ? 'text-white' : 'text-gray-900'
                  }`}>{selectedTicket.subject}</h3>
                </div>
                <button 
                  onClick={() => {
                    triggerHaptic('light');
                    setSelectedTicket(null);
                  }}
                  className={`p-3 rounded-2xl transition-all active:scale-90 ${
                    theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-white/40' : 'bg-gray-100 hover:bg-gray-200 text-gray-500'
                  }`}
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 no-scrollbar">
                {(selectedTicket.ticket_messages || []).map(msg => (
                  <div key={msg.id} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[85%] p-5 rounded-[24px] text-xs font-bold leading-relaxed uppercase tracking-tight ${
                      msg.sender === 'user' 
                        ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-tr-none shadow-lg shadow-blue-600/10' 
                        : theme === 'dark'
                          ? 'bg-white/5 text-white/60 border border-white/10 rounded-tl-none'
                          : 'bg-gray-50 text-gray-600 border border-gray-200 rounded-tl-none'
                    }`}>
                      {msg.message}
                    </div>
                    <div className="flex items-center gap-2 mt-2 px-1">
                      {msg.sender === 'admin' && (
                        <div className="w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center">
                          <UserIcon className="w-2 h-2 text-white" />
                        </div>
                      )}
                      <span className={`text-[8px] font-black uppercase tracking-widest ${
                        theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                      }`}>
                        {msg.sender === 'admin' ? 'Support Agent' : 'You'} • {msg.created_at ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className={`p-6 border-t ${
                theme === 'dark' ? 'border-white/5 bg-white/[0.02]' : 'border-gray-100 bg-gray-50/50'
              }`}>
                <form onSubmit={handleSendReply} className="space-y-4">
                  <div className="relative">
                    <textarea
                      value={replyMessage}
                      onChange={(e) => setReplyMessage(e.target.value)}
                      placeholder="Type your reply..."
                      className={`w-full px-5 py-4 rounded-2xl text-[11px] font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all resize-none uppercase ${
                        theme === 'dark' 
                          ? 'bg-white/5 border border-white/10 text-white placeholder:text-white/10' 
                          : 'bg-white border border-gray-200 text-gray-900 placeholder:text-gray-300 shadow-sm'
                      }`}
                      rows={2}
                    />
                    <button
                      type="submit"
                      disabled={isSendingReply || !replyMessage.trim()}
                      className={`absolute right-3 bottom-3 p-2 rounded-xl transition-all ${
                        replyMessage.trim() 
                          ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20 active:scale-90' 
                          : theme === 'dark' ? 'bg-white/5 text-white/10' : 'bg-gray-100 text-gray-300'
                      }`}
                    >
                      {isSendingReply ? (
                        <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between px-1">
                    <div className={`flex items-center gap-2 ${theme === 'dark' ? 'text-white/10' : 'text-gray-300'}`}>
                      <Bell className="w-3 h-3" />
                      <span className="text-[8px] font-black uppercase tracking-[0.2em]">Bot notifications enabled</span>
                    </div>
                    <button 
                      type="button"
                      onClick={() => {
                        triggerHaptic('medium');
                        window.open('https://t.me/BoostPilotBot', '_blank');
                      }}
                      className={`text-[8px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-colors ${
                        theme === 'dark' ? 'text-white/20 hover:text-white/40' : 'text-gray-400 hover:text-blue-600'
                      }`}
                    >
                      Support Bot <ExternalLink className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
  );
}
