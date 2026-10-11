'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { HomeTab } from './tabs/HomeTab';
import { ServicesTab } from './tabs/ServicesTab';
import { NewOrderTab } from './tabs/NewOrderTab';
import { OrdersTab } from './tabs/OrdersTab';
import { AccountTab } from './tabs/AccountTab';
import { SupportTab } from './tabs/SupportTab';
import { AuthScreen } from './auth/AuthScreen';
import {
  Home,
  Search,
  PlusCircle,
  ClipboardList,
  User as UserIcon,
  Sun,
  Moon,
  Zap,
  Wallet,
  Check,
  X,
  Bell,
  LogOut
} from 'lucide-react';
import Image from 'next/image';
import { User, Service, Order, Announcement } from '../types';
import { getEffectiveMarkup, formatPrice } from '../utils';
import { displayName } from '../utils/display-name';
import { toClientNotification, MiniAppNotification } from '@/lib/miniapp/notifications';
import { Skeleton } from "@/components/ui/skeleton";
import { AnnouncementPopup } from '../../announcements/components/AnnouncementPopup';
import { useModalDismiss } from '@/lib/shared/use-modal-dismiss';

// --- Skeletons ---

const NAV_TABS = [
  { id: 'home', icon: Home, label: 'Home' },
  { id: 'services', icon: Search, label: 'Services' },
  { id: 'new-order', icon: PlusCircle, label: 'Order' },
  { id: 'orders', icon: ClipboardList, label: 'History' },
  { id: 'account', icon: UserIcon, label: 'Profile' },
] as const;

const HomeSkeleton = () => (
  <div className="space-y-8 animate-in fade-in duration-700">
    {/* Hero Skeleton */}
    <div className="relative overflow-hidden rounded-[2rem] p-8 bg-muted/50 border border-border/50">
      <div className="space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-6 w-32 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-10 w-3/4 rounded-xl" />
            <Skeleton className="h-10 w-1/2 rounded-xl" />
          </div>
          <Skeleton className="h-3 w-24 rounded-full" />
        </div>
        <div className="flex gap-3 pt-2">
          <Skeleton className="h-12 flex-1 rounded-2xl" />
          <Skeleton className="h-12 flex-1 rounded-2xl" />
        </div>
      </div>
    </div>
    
    {/* Stats Skeleton */}
    <div className="grid grid-cols-2 gap-4">
      <Skeleton className="h-32 rounded-[24px]" />
      <Skeleton className="h-32 rounded-[24px]" />
    </div>

    {/* Quick Reorder Skeleton */}
    <div className="space-y-4">
      <div className="flex justify-between items-center px-1">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-12" />
      </div>
      <div className="flex gap-4 overflow-x-hidden -mx-4 px-4">
        <Skeleton className="h-[180px] w-[260px] flex-shrink-0 rounded-2xl" />
        <Skeleton className="h-[180px] w-[260px] flex-shrink-0 rounded-2xl" />
      </div>
    </div>

    {/* Announcements Skeleton */}
    <div className="space-y-4">
      <Skeleton className="h-4 w-40" />
      <div className="space-y-3">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    </div>
  </div>
);

const ServicesSkeleton = () => (
  <div className="space-y-6 animate-in fade-in duration-500">
    {/* Search & Filter Skeleton */}
    <div className="flex gap-2 -mx-1">
      <Skeleton className="h-10 flex-1 rounded-xl" />
      <Skeleton className="h-10 w-10 rounded-xl" />
    </div>

    {/* Platforms Skeleton */}
    <div className="flex gap-2 overflow-x-hidden">
      {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-9 w-24 flex-shrink-0 rounded-full" />)}
    </div>

    {/* Category Dropdown Skeleton */}
    <Skeleton className="h-14 w-full rounded-xl" />

    {/* Services List Skeleton */}
    <div className="rounded-2xl border border-border/50 overflow-hidden bg-muted/20">
       {[1, 2, 3, 4, 5, 6].map(i => (
         <div key={i} className="flex items-center gap-3 p-4 border-b border-border/50 last:border-0">
           <Skeleton className="h-8 w-8 rounded-lg" />
           <Skeleton className="h-4 w-4 rounded-full opacity-50" />
           <div className="flex-1 space-y-2">
             <div className="flex items-center gap-2">
               <Skeleton className="h-3 w-8 opacity-20" />
               <Skeleton className="h-4 w-3/4 rounded-md" />
             </div>
             <Skeleton className="h-2 w-24 ml-12 opacity-30" />
           </div>
           <div className="text-right space-y-1">
             <Skeleton className="h-4 w-12 ml-auto" />
             <Skeleton className="h-2 w-8 ml-auto" />
           </div>
         </div>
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
       {[1, 2, 3, 4, 5].map(i => (
         <Skeleton key={i} className="h-28 w-full rounded-2xl" />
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
 
 const AccountSkeleton = () => (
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

// Helper: canonical completed status checker
const COMPLETED_STATUSES = new Set(['completed', 'complete', 'partial', 'finished', 'done']);
function isCompleted(status?: string | null) {
  return COMPLETED_STATUSES.has((status || '').toLowerCase());
}

// Kept at module scope so the randomness never runs during component render.
function newIdempotencyKey(userId?: string | null) {
  return `${userId || 'anon'}-${Date.now()}-${Math.random().toString(36).substring(7)}`;
}

const subscribeNothing = () => () => {};
const clientMounted = () => true;
const serverMounted = () => false;

function readInitialTheme(): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'dark';
  try {
    const stored = window.localStorage.getItem('bp_theme');
    if (stored === 'light' || stored === 'dark') return stored;
    const scheme = (window as any).Telegram?.WebApp?.colorScheme;
    if (scheme === 'light' || scheme === 'dark') return scheme;
  } catch {
    // Ignore storage errors and fall back to the dark default.
  }
  return 'dark';
}

export default function MiniAppContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // The mini-app shell is client-only; report "mounted" from a subscription so
  // hydration does not need a cascading setState.
  const mounted = useSyncExternalStore(subscribeNothing, clientMounted, serverMounted);
  const [activeTab, setActiveTab] = useState('home');
  // Browser-only theming is resolved before the first paint instead of in an
  // effect: the shell renders nothing until `mounted`, so there is no markup to
  // mismatch against the server.
  const [theme, setTheme] = useState<'dark' | 'light'>(() => readInitialTheme());
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [loadingStates, setLoadingStates] = useState({
    services: false,
    orders: false,
    tickets: false,
    referrals: false,
    gateways: false,
    transactions: false,
    favorites: false
  });
  const [user, setUser] = useState<User | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [totalCompletedOrders, setTotalCompletedOrders] = useState<number>(0);
  const [fxRates, setFxRates] = useState<any[]>([]);
  const [isUpdatingCurrency, setIsUpdatingCurrency] = useState(false);
  const [promos, setPromos] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [viewedAnnouncementIds, setViewedAnnouncementIds] = useState<string[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc' | 'popularity' | 'speed'>('default');
  const [searchQuery, setSearchQuery] = useState('');
  const [dbPlatforms, setDbPlatforms] = useState<any[]>([]);
  const [dbCategories, setDbCategories] = useState<any[]>([]);
  const [selectedPlatformId, setSelectedPlatformId] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isPlatformCollapsed, setIsPlatformCollapsed] = useState(false);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);
  const [showDescription, setShowDescription] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [orderFormData, setOrderFormData] = useState({ 
    link: '', 
    quantity: 0, 
    promo_code: '', 
    runs: 0, 
    interval: 0,
    details: {} as Record<string, any>
  });
  const [isOrdering, setIsOrdering] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [lastOrder, setLastOrder] = useState<any>(null);
  const [appliedPromo, setAppliedPromo] = useState<any>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [isUpdatingConsent, setIsUpdatingConsent] = useState(false);
  const [_toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const _showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);
  const [currencyError, setCurrencyError] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [isCreatingTicket, setIsCreatingTicket] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [replyMessage, setReplyMessage] = useState('');
  const [ticketFormData, setTicketFormData] = useState({ subject: '', message: '', category: 'general' });
  const [transactions, setTransactions] = useState<any[]>([]);
  const [historyView, setHistoryView] = useState<'orders' | 'transactions'>('orders');
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'processing' | 'in_progress' | 'completed' | 'partial' | 'canceled' | 'refills'>('all');
  const [navHistory, setNavHistory] = useState<string[]>([]);
  const orderActionsRef = useRef<Set<string>>(new Set());
  const [isCheckingPayment, setIsCheckingPayment] = useState(false);
  const [orderActionError, setOrderActionError] = useState<string | null>(null);

  // Adopt the requested service during render instead of scheduling a second
  // render from an effect.
  if (selectedServiceId && services.length > 0) {
    const requestedService = services.find(s => s.id === selectedServiceId);
    if (requestedService) {
      setSelectedService(requestedService);
      setSelectedServiceId(null);
    }
  }

  // Keep selectedService in sync with real-time updates
  if (selectedService && services.length > 0) {
    const latestService = services.find(s => s.id === selectedService.id);
    if (latestService && JSON.stringify(latestService) !== JSON.stringify(selectedService)) {
      setSelectedService(latestService);
    }
  }
  
  // Referral & Settings State
  const [referralStats, setReferralStats] = useState<any>(null);
  const [referralLink, setReferralLink] = useState<string>('');
  const [referralLeaderboard, setReferralLeaderboard] = useState<any[]>([]);
  const [referralConfig, setReferralConfig] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [gateways, setGateways] = useState<any[]>([]);
  const [gatewaysConfig, setGatewaysConfig] = useState<Record<string, any>>({});
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [hasInitializedAmount, setHasInitializedAmount] = useState(false);
  const channelsRef = useRef<any[]>([]);
  const supabaseRef = useRef<any>(null);

  // Memoize unread notifications count to prevent recalculation on every render
  const unreadNotificationsCount = useMemo(() => 
    notifications.filter(n => !n.read).length, 
    [notifications]
  );

  // Initialize payment amount to 0 once rates have arrived
  if (user && Array.isArray(fxRates) && fxRates.length > 0 && !hasInitializedAmount) {
    setHasInitializedAmount(true);
    setPaymentAmount(0);
  }
  const [selectedGateway, setSelectedGateway] = useState<string>('heleket');
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false);
  const [showAddFundsForm, setShowAddFundsForm] = useState(false);
  const [showBalanceMenu, setShowBalanceMenu] = useState(false);
  const [showNotificationsPanel, setShowNotificationsPanel] = useState(false);
  const [showAnnouncements, setShowAnnouncements] = useState(false);

  // Use a ref to access latest orders in real-time subscription without resubscribing
  const ordersRef = useRef<Order[]>([]);
  const orderInProgressRef = useRef(false);
  const debouncedFetchInitialDataRef = useRef<NodeJS.Timeout | null>(null);
  
  // Refs to access current state without causing re-renders
  const gatewaysRef = useRef<any[]>([]);
  const ticketsRef = useRef<any[]>([]);
  const transactionsRef = useRef<any[]>([]);
  
  useEffect(() => { ordersRef.current = orders; }, [orders]);
  useEffect(() => { gatewaysRef.current = gateways; }, [gateways]);
  useEffect(() => { ticketsRef.current = tickets; }, [tickets]);
  useEffect(() => { transactionsRef.current = transactions; }, [transactions]);

  // Clear validation errors when switching tabs (during render, so the new tab
  // never paints with a stale message).
  const [prevActiveTab, setPrevActiveTab] = useState(activeTab);
  if (prevActiveTab !== activeTab) {
    setPrevActiveTab(activeTab);
    setValidationError(null);
    setCurrencyError(null);
    setPromoError(null);
    setInvoiceError(null);
    setOrderActionError(null);
  }

  // Scroll to top on tab change
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeTab]);

  const getWebApp = useCallback(async () => {
    if (typeof window !== "undefined") {
      try {
        const { default: WebApp } = await import('@twa-dev/sdk');
        return WebApp;
      } catch (e) {
        console.error('Failed to load TWA SDK', e);
      }
    }
    return null;
  }, []);

  // Cache WebApp instance to avoid repeated imports
  const webAppRef = useRef<any>(null);
  const getWebAppCached = useCallback(async () => {
    if (webAppRef.current) return webAppRef.current;
    webAppRef.current = await getWebApp();
    return webAppRef.current;
  }, [getWebApp]);

  const triggerHaptic = useCallback((type: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection' = 'light') => {
    // Make haptic feedback non-blocking to prevent UI delays
    getWebAppCached().then(WebApp => {
      if (WebApp && WebApp.HapticFeedback) {
        try {
          if (type === 'selection') {
            WebApp.HapticFeedback.selectionChanged();
          } else if (['success', 'warning', 'error'].includes(type)) {
            WebApp.HapticFeedback.notificationOccurred(type as any);
          } else {
            WebApp.HapticFeedback.impactOccurred(type as any);
          }
        } catch (e) {
          // Silently fail if haptic feedback fails
        }
      }
    }).catch(() => {
      // Silently fail if WebApp loading fails
    });
  }, [getWebAppCached]);

  const lastFetchedRef = useRef<Record<string, number>>({});
  const fetchingTabsRef = useRef<Set<string>>(new Set());

  const fetchInitialData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setInitError(null);
      const WebApp = await getWebApp();
      const initData = WebApp?.initData || '';
      const headers = { 'x-telegram-init-data': initData };
      const timestamp = Date.now();

      // Timeout so a hung request can't strand the user on the splash
      // screen forever.
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      let res: Response;
      try {
        res = await fetch(`/api/miniapp/init?t=${timestamp}`, {
          headers,
          cache: 'no-store',
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      
      if (res.status === 401) {
        if (initData) {
          console.warn('MiniApp: Unauthorized access, redirecting to open-in-telegram');
          router.push('/miniapp/open-in-telegram');
        } else {
          console.warn('MiniApp: Website session expired, showing sign-in');
          setAuthRequired(true);
        }
        return;
      }

      if (!res.ok) {
        throw new Error(`API error: ${res.status}`);
      }

      if (res.ok) {
        const data = await res.json();
        
        if (data.services && data.services.length > 0) {
          const s = data.services[0];
          console.log('MiniApp: First service joins:', {
            id: s.id,
            hasPlatforms: !!s.platforms,
            hasCategories: !!s.categories,
            platformName: s.platforms?.name,
            categoryName: s.categories?.name
          });
        }

        setUser(data.user);
        setTermsAccepted(!!data.user?.terms_accepted);
        setAnnouncements(data.announcements);
        setViewedAnnouncementIds(data.viewedAnnouncements || []);
        setPromos(data.promos);
        setDbPlatforms(data.platforms || []);
        setDbCategories(data.categories || []);
        setFxRates(data.fxRates);
        setGatewaysConfig(data.gatewaysConfig || {});
        const initialServices = data.services || [];
        setServices(initialServices);

        if ((!initialServices || initialServices.length === 0)) {
          // Fallback for environments where /api/miniapp/init does not include services
          try {
            const fallbackServicesResp = await fetch(`/api/miniapp/services?t=${timestamp}`, {
              headers,
              cache: 'no-store'
            });
            if (fallbackServicesResp.ok) {
              const fallbackServices = await fallbackServicesResp.json();
              setServices(Array.isArray(fallbackServices) ? fallbackServices : []);
            }
          } catch (fallbackErr) {
            console.warn('MiniApp: Fallback services fetch failed', fallbackErr);
          }
        }

        setTransactions(prev => {
          // Merge new transactions with existing ones, avoiding duplicates by ID
          const txMap = new Map(prev.map(t => [t.id, t]));
          (data.transactions || []).forEach((t: any) => {
            // If transaction doesn't exist, add it. If it does, merge updates
            if (!txMap.has(t.id)) {
              txMap.set(t.id, t);
            } else {
              const existing = txMap.get(t.id)!;
              txMap.set(t.id, { ...existing, ...t });
            }
          });
          return Array.from(txMap.values())
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        });
        
        // Merge orders to avoid losing real-time updates that might have arrived during fetch
        const initialOrders = data.orders || [];
        setOrders(prev => {
          const orderMap = new Map(prev.map(o => [o.id, o]));
          initialOrders.forEach((o: Order) => {
            if (!orderMap.has(o.id)) {
              orderMap.set(o.id, o);
            } else {
              orderMap.set(o.id, { ...(orderMap.get(o.id) || {}), ...o });
            }
          });
          return Array.from(orderMap.values())
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        });

        // Mark tabs as fresh to avoid immediate redundant fetches
        const nowFetch = Date.now();
        lastFetchedRef.current['home'] = nowFetch;
        lastFetchedRef.current['services'] = nowFetch;
        lastFetchedRef.current['orders'] = nowFetch;
        
        // Use API's totalCompletedOrders which reflects ALL completed orders in DB, not just fetched orders
        setTotalCompletedOrders(data.totalCompletedOrders || 0);
        setFavorites(data.favorites || []);

        console.log('MiniApp: Data state updated:', {
          platforms: (data.platforms || []).map((p: any) => ({ id: p.id, name: p.name })),
          categories: (data.categories || []).slice(0, 3).map((c: any) => ({ id: c.id, name: c.name, platform_id: c.platform_id })),
          servicesCount: (data.services || []).length
        });
      }
    } catch (error) {
      console.error('Failed to fetch initial data:', error);
      setInitError(
        error instanceof DOMException && error.name === 'AbortError'
          ? 'Connection timed out. Check your internet and try again.'
          : 'Could not load BoostPilot. Check your connection and try again.',
      );
    } finally {
      if (!silent) {
        setLoading(false);
        setIsInitialLoading(false);
      }
    }
  }, [getWebApp, router, setUser, setServices, setOrders, setTransactions, setAnnouncements, setPromos, setDbPlatforms, setDbCategories, setFxRates, setGatewaysConfig, setTotalCompletedOrders, setTermsAccepted, setFavorites]);

  const fetchTabSpecificData = useCallback(async (tab: string, silent = false) => {
    // Avoid redundant fetches within 30 seconds
    const now = Date.now();
    // Use a shorter throttle for critical data like gateways/account (5 seconds)
    const throttleTime = (tab === 'account' || tab === 'home') ? 5000 : 30000;
    if (lastFetchedRef.current[tab] && now - lastFetchedRef.current[tab] < throttleTime && silent) {
      return;
    }
    // In-flight guard: a second call while one is running would race and
    // the slower (staler) response could win.
    if (fetchingTabsRef.current.has(tab)) return;
    fetchingTabsRef.current.add(tab);

    try {
      const WebApp = await getWebApp();
      const initData = WebApp?.initData || '';
      const headers = { 'x-telegram-init-data': initData };
      const timestamp = Date.now();

      if (!silent) {
        setLoadingStates(prev => {
          const newState = { ...prev };
          if (tab === 'services') newState.services = true;
          if (tab === 'orders') {
            newState.orders = true;
            newState.transactions = true;
          }
          if (tab === 'support') newState.tickets = true;
          if (tab === 'account') {
            newState.referrals = true;
            newState.gateways = true;
            newState.transactions = true;
          }
          return newState;
        });
      }

      const endpoints: Record<string, string[]> = {
        home: ['/api/miniapp/orders', '/api/miniapp/services', '/api/miniapp/user/referrals'],
        services: ['/api/miniapp/services', '/api/miniapp/user/favorites'],
        orders: ['/api/miniapp/orders', '/api/miniapp/payments/transactions'],
        support: ['/api/miniapp/tickets'],
        account: ['/api/miniapp/user/referrals', '/api/miniapp/payments/gateways', '/api/miniapp/payments/transactions']
      };

      const currentEndpoints = endpoints[tab] || [];
      if (currentEndpoints.length === 0) return;

      const responses = await Promise.all(
        currentEndpoints.map(url => fetch(`${url}?t=${timestamp}`, { 
          headers,
          cache: 'no-store'
        }))
      );

      for (let i = 0; i < responses.length; i++) {
        const res = responses[i];
        const url = currentEndpoints[i];
        if (res.ok) {
          try {
            const data = await res.json();
            if (url.includes('/services')) {
              setServices(data);
            }
            if (url.includes('/favorites')) setFavorites(data);
            if (url.includes('/orders')) {
              // Full list from the server: replace so server-side
              // deletions/cancellations reconcile instead of living forever.
              setOrders(
                [...data].sort(
                  (a: Order, b: Order) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
                ),
              );
            }
            if (url.includes('/tickets')) setTickets(data);
            if (url.includes('/referrals')) {
              setReferralStats(data.stats);
              setReferralLink(data.link);
              setReferralLeaderboard(data.leaderboard);
              setReferralConfig(data.config);
            }
            if (url.includes('/gateways')) setGateways(data);
            if (url.includes('/transactions')) {
              setTransactions(prev => {
                // Merge API transactions with existing ones, avoiding duplicates by ID
                const txMap = new Map(prev.map(t => [t.id, t]));
                (data || []).forEach((t: any) => {
                  if (!txMap.has(t.id)) {
                    txMap.set(t.id, t);
                  } else {
                    // Merge updates but preserve locally updated data if newer
                    const existing = txMap.get(t.id)!;
                    txMap.set(t.id, { ...existing, ...t });
                  }
                });
                // Sort by created_at DESC to keep newest first
                return Array.from(txMap.values())
                  .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
              });
            }
          } catch (parseError) {
            console.error(`MiniApp: Failed to parse response from ${url}:`, parseError);
          }
        } else {
          console.error(`MiniApp: API error from ${url} (${res.status}):`, res.statusText);
          // Only show user-facing error if not silent (don't flood on background refreshes)
          if (!silent) {
            setValidationError(`Failed to load data. Please check your connection and try again.`);
          }
        }
      }
      // Stamp only after the fetch completed so a failed/aborted request
      // doesn't block the next refresh for the full throttle window.
      lastFetchedRef.current[tab] = Date.now();
    } catch (error) {
      console.error(`Failed to fetch ${tab} data:`, error);
    } finally {
      fetchingTabsRef.current.delete(tab);
      setLoadingStates(prev => {
        const newState = { ...prev };
        if (tab === 'services') newState.services = false;
        if (tab === 'orders') {
          newState.orders = false;
          newState.transactions = false;
        }
        if (tab === 'support') newState.tickets = false;
        if (tab === 'account') {
          newState.referrals = false;
          newState.gateways = false;
          newState.transactions = false;
        }
        return newState;
      });
    }
  }, [getWebApp, setFavorites, setTickets, setReferralStats, setReferralLink, setReferralLeaderboard, setReferralConfig, setGateways, setTransactions, setServices, setOrders, setLoadingStates]);

  const fetchData = useCallback(async (silent = false) => {
    console.log('MiniApp: fetchData called');
    
    try {
      if (!silent) setLoading(true);
      
      // Core data (Platforms, Categories, User, Promos, Announcements, Services, Orders, Favorites)
      // are all fetched in a single optimized request now.
      console.log('MiniApp: Fetching core data...');
      await fetchInitialData(true);

      // If the current tab requires additional data (e.g. support or account), fetch that too
      if (activeTab === 'support' || activeTab === 'account') {
        await fetchTabSpecificData(activeTab, true);
      }

      console.log('MiniApp: Data fetch completed');

    } catch (error) {
      console.error('Error during fetchData:', error);
    } finally {
      if (!silent) {
        setLoading(false);
        setIsInitialLoading(false);
      }
    }
  }, [fetchInitialData, fetchTabSpecificData, activeTab]);

  // Background verification for pending deposits. A deposit row only flips
  // from pending to success/failed when the gateway is asked, so without
  // this the status would stay "pending" until the user presses VERIFY.
  const autoCheckRunningRef = useRef(false);
  const verifyPaymentSilently = useCallback(async (transactionId: string) => {
    if (autoCheckRunningRef.current) return;
    autoCheckRunningRef.current = true;
    try {
      const WebApp = await getWebApp();
      const res = await fetch('/api/miniapp/payments/check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp?.initData || ''
        },
        body: JSON.stringify({ transactionId })
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data.status !== 'pending') {
        fetchData(true);
        // Only surface an alert when money actually arrived; failed flips
        // the chip red via realtime/poll silently, pending stays silent.
        if (data.status === 'success') {
          triggerHaptic('success');
          if (WebApp && WebApp.showAlert) {
            WebApp.showAlert(data.message);
          }
        }
      }
    } catch (error) {
      console.warn('Auto payment check failed:', error);
    } finally {
      autoCheckRunningRef.current = false;
    }
  }, [getWebApp, fetchData, triggerHaptic]);

  // The subscription below must stay mounted for the life of the screen, so it
  // reads the latest values through refs instead of resubscribing every time
  // they change.
  const fetchInitialDataRef = useRef(fetchInitialData);
  useEffect(() => { fetchInitialDataRef.current = fetchInitialData; }, [fetchInitialData]);
  const selectedTicketRef = useRef(selectedTicket);
  useEffect(() => { selectedTicketRef.current = selectedTicket; }, [selectedTicket]);

  // Notifications are served by /api/miniapp/notifications, which scopes rows to
  // the caller's Telegram identity server-side. Reading the table directly from
  // the browser returns nothing (RLS is `auth.uid() = user_id` and the mini-app
  // has no Supabase session), so this used to render an always-empty panel.
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;

    (async () => {
      try {
        const WebApp = await getWebApp();
        const res = await fetch('/api/miniapp/notifications', {
          headers: { 'x-telegram-init-data': WebApp?.initData || '' },
          cache: 'no-store',
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows = await res.json();
        if (!cancelled && Array.isArray(rows)) setNotifications(rows);
      } catch (error) {
        console.warn('MiniApp: notifications fetch failed', error);
      }
    })();

    return () => { cancelled = true; };
  }, [user?.id, getWebApp]);

  // Real-time subscription for orders, announcements, services, platforms and categories
  useEffect(() => {
    if (!user?.id) return;
    const userId = user.id;

    let active = true;

    async function setupRealTimeSubscription() {
      const supabase = await createClient();
      if (!active) return; // Effect cleaned up while awaiting - don't leak.
      supabaseRef.current = supabase;
      console.log('MiniApp: Subscribing to real-time updates');

      // Clear existing channels before setting up new ones
      channelsRef.current.forEach(channel => {
        console.log(`MiniApp: Cleaning up channel ${channel.topic}`);
        supabase.removeChannel(channel);
      });
      channelsRef.current = [];
      
      
      // Simple throttle ref to prevent spamming full refreshes
      const immediateSyncRef: { current: null | number } = { current: null };

      // User specific orders
      const ordersChannel = supabase
        .channel(`user-orders-${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*', // Listen to all changes (INSERT, UPDATE, DELETE)
            schema: 'public',
            table: 'orders',
            filter: `user_id=eq.${userId}`
          },
          (payload) => {
          console.log('MiniApp: Real-time order change received:', {
            eventType: payload.eventType,
            new: payload.new,
            old: payload.old
          });
          
          if (payload.eventType === 'INSERT') {
            const newOrder = payload.new as Order;
            setOrders(prev => {
              // Avoid duplicates
              if (prev.some(o => o.id === newOrder.id)) {
                console.log(`MiniApp: Order ${newOrder.id} already exists in state, skipping insert`);
                return prev;
              }
              console.log(`MiniApp: Adding new order ${newOrder.id} to state`);
              return [newOrder, ...prev];
            });

            // Update total completed orders if inserted as completed-like status
            const status = (newOrder.status || '').toLowerCase();
            if (isCompleted(status)) {
              setTotalCompletedOrders(prev => prev + 1);
            }

            // Show notification for final statuses
            if (isCompleted(status)) {
              triggerHaptic('success');
            } else if (['cancelled', 'failed', 'refunded'].includes(status)) {
              triggerHaptic('warning');
            }
            // Force an immediate background sync to ensure UI/state matches DB
            if (!immediateSyncRef.current) {
              immediateSyncRef.current = window.setTimeout(() => {
                console.log('MiniApp: Forced sync after order INSERT');
                fetchInitialDataRef.current(true);
                immediateSyncRef.current = null;
              }, 50);
            }
          } else if (payload.eventType === 'UPDATE') {
            const updatedOrder = payload.new as Order;
            const oldOrder = ordersRef.current.find(o => o.id === updatedOrder.id);
            const oldStatus = (oldOrder?.status || '').toLowerCase();
            const newStatus = (updatedOrder.status || '').toLowerCase();

            setOrders(prev => {
              console.log(`MiniApp: Updating order ${updatedOrder.id} in state`, {
                oldStatus: oldOrder?.status,
                newStatus: updatedOrder.status
              });
              
              return prev.map(o => 
                o.id === updatedOrder.id ? { ...o, ...updatedOrder } : o
              );
            });
            
            // Increment/Decrement total completed orders based on status change
            if (!isCompleted(oldStatus) && isCompleted(newStatus)) {
              console.log(`MiniApp: Order ${updatedOrder.id} transitioned to completed-like status. Incrementing total count.`);
              setTotalCompletedOrders(prev => prev + 1);
            } else if (isCompleted(oldStatus) && !isCompleted(newStatus)) {
              console.log(`MiniApp: Order ${updatedOrder.id} transitioned out of completed-like status. Decrementing total count.`);
              setTotalCompletedOrders(prev => Math.max(0, prev - 1));
            }
            
            // Get old order to trigger notifications (check after state updates)
            // Use a timeout to ensure ordersRef is updated
            setTimeout(() => {
              const currentStatus = (updatedOrder.status || '').toLowerCase();
              
              // Show notification if status changed to final state
              if (oldOrder && oldOrder.status !== updatedOrder.status) {
                if (isCompleted(currentStatus)) {
                  triggerHaptic('success');
                } else if (['cancelled', 'failed', 'refunded'].includes(currentStatus)) {
                  triggerHaptic('warning');
                }
              }
            }, 0);
            
            // Force a short sync after updates to capture any derived changes
            if (!immediateSyncRef.current) {
              immediateSyncRef.current = window.setTimeout(() => {
                console.log('MiniApp: Forced sync after order UPDATE');
                fetchInitialDataRef.current(true);
                immediateSyncRef.current = null;
              }, 100);
            }
          } else if (payload.eventType === 'DELETE') {
            const deletedOrderId = payload.old.id;
            const deletedOrder = ordersRef.current.find(o => o.id === deletedOrderId);
            
            console.log(`MiniApp: Deleting order ${deletedOrderId} from state`);
            setOrders(prev => prev.filter(o => o.id !== deletedOrderId));

            // Decrement total completed orders if the deleted order was a completed-like status
            const deletedStatus = (deletedOrder?.status || '').toLowerCase();
            if (isCompleted(deletedStatus)) {
              setTotalCompletedOrders(prev => Math.max(0, prev - 1));
            }
            if (!immediateSyncRef.current) {
              immediateSyncRef.current = window.setTimeout(() => {
                console.log('MiniApp: Forced sync after order DELETE');
                fetchInitialDataRef.current(true);
                immediateSyncRef.current = null;
              }, 100);
            }
          }
        }
      )
      .subscribe((status) => {
        console.log(`MiniApp: Orders channel status for user ${userId}:`, status);
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('MiniApp: Orders subscription error, triggering full refresh');
          triggerHaptic('error');
          // Force immediate full data refresh on subscription errors
          fetchInitialDataRef.current(true);
          // Schedule another refresh in case data is stale
          setTimeout(() => fetchInitialDataRef.current(true), 2000);
        }
      });
      channelsRef.current.push(ordersChannel);

    // User specific transactions
    const transactionsChannel = supabase
      .channel(`user-transactions-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          console.log('MiniApp: Real-time transaction change received:', payload);
          if (payload.eventType === 'INSERT') {
            const newTx = payload.new as any;
            setTransactions(prev => {
              // If an optimistic transaction exists for the same reference, merge/replace it
              if (prev.some(tx => tx.reference === newTx.reference)) {
                return prev.map(tx => tx.reference === newTx.reference ? { ...tx, ...newTx } : tx);
              }
              // Otherwise, avoid exact id duplicates and prepend
              if (prev.some(tx => tx.id === newTx.id)) return prev;
              const updated = [newTx, ...prev];
              // Sort by created_at DESC to keep newest first
              return updated.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
            });
            // Update balance if transaction is success - perform immediate sync and short retry
            if (newTx.status === 'success') {
              console.log('MiniApp: Transaction received:', newTx.type, '- ensuring balance in sync');
              // Immediate sync
              fetchInitialDataRef.current(true);
              // Retry after brief delay in case of race
              setTimeout(() => fetchInitialDataRef.current(true), 500);
              if (newTx.type === 'add_fund') {
                triggerHaptic('success');
              }
            }
          } else if (payload.eventType === 'UPDATE') {
            const updatedTx = payload.new as any;
            const oldTx = payload.old as any;
            setTransactions(prev => prev.map(tx => 
              tx.id === updatedTx.id ? { ...tx, ...updatedTx } : tx
            ));
            if (updatedTx.status === 'success' && (!oldTx || oldTx.status !== 'success')) {
              console.log('MiniApp: Transaction status changed to success, syncing balance');
              if (debouncedFetchInitialDataRef.current) {
                clearTimeout(debouncedFetchInitialDataRef.current);
              }
              debouncedFetchInitialDataRef.current = setTimeout(() => {
                console.log('MiniApp: Refreshing user balance after transaction status change');
                fetchInitialDataRef.current(true);
                debouncedFetchInitialDataRef.current = null;
              }, 50);
              triggerHaptic('success');
            }
          } else if (payload.eventType === 'DELETE') {
            setTransactions(prev => prev.filter(tx => tx.id !== payload.old.id));
          }
        }
      )
      .subscribe((status) => {
        console.log(`MiniApp: Transactions channel status for user ${userId}:`, status);
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('MiniApp: Transactions subscription error, triggering full refresh');
          triggerHaptic('error');
          // Critical: Force immediate refresh of user data including balance
          fetchInitialDataRef.current(true);
          // Schedule another refresh to ensure balance is synced
          setTimeout(() => fetchInitialDataRef.current(true), 2000);
        }
      });
      channelsRef.current.push(transactionsChannel);


    // User specific balance/profile updates - CRITICAL for order deductions
    const userChannel = supabase
      .channel(`user-profile-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'users',
          filter: `id=eq.${userId}`
        },
        (payload) => {
          console.log('MiniApp: User profile update received - balance:', {
            newBalance: payload.new.balance,
            oldBalance: payload.old?.balance,
            changed: payload.new.balance !== payload.old?.balance
          });
          
          setUser(prev => {
            if (!prev) return (payload.new as User);
            const updated = { ...prev, ...payload.new };
            if (updated.balance !== prev.balance) {
              console.log('MiniApp: Balance synced via real-time:', prev.balance, '=>', updated.balance);
            }
            return updated;
          });
          
          // If the completed order count was changed server-side, use DB's authoritative value
          if (payload.new.completed_order_count !== undefined && payload.new.completed_order_count !== payload.old?.completed_order_count) {
            setTotalCompletedOrders(payload.new.completed_order_count || 0);
          }

          if (payload.new.terms_accepted !== undefined) {
            setTermsAccepted(payload.new.terms_accepted);
          }
        }
      )
      .subscribe((status) => {
        console.log(`MiniApp: User profile channel status:`, status);
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('MiniApp: User profile subscription error, triggering refresh');
          triggerHaptic('error');
          fetchInitialDataRef.current(true);
        }
      });
      channelsRef.current.push(userChannel);

    // Tickets real-time updates
    const ticketsChannel = supabase
      .channel(`user-tickets-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tickets',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          console.log('MiniApp: Ticket update received:', payload.eventType, payload.new);
          if (payload.eventType === 'INSERT') {
            setTickets(prev => [payload.new, ...prev]);
            triggerHaptic('light');
          } else if (payload.eventType === 'UPDATE') {
            setTickets(prev => prev.map(t => t.id === payload.new.id ? { ...t, ...payload.new } : t));
            setSelectedTicket((prev: any) => {
              if (prev?.id === payload.new.id) {
                return { ...prev, ...payload.new };
              }
              return prev;
            });
          } else if (payload.eventType === 'DELETE') {
            setTickets(prev => prev.filter(t => t.id !== payload.old.id));
          }
        }
      )
      .subscribe();
      channelsRef.current.push(ticketsChannel);

    // Ticket messages (replies from admin)
    const messagesChannel = supabase
      .channel(`user-ticket-messages-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'ticket_messages'
        },
        async (payload) => {
          const newMessage = payload.new as any;
          // Check if this message belongs to any of the user's tickets
          // We use the tickets ref or state to verify
          setTickets(prev => {
            const belongsToUser = prev.some(t => t.id === newMessage.ticket_id);
            if (belongsToUser) {
              console.log('MiniApp: Real-time ticket message received:', newMessage);
              
              // If we are currently viewing this ticket, add the message
              if (selectedTicketRef.current?.id === newMessage.ticket_id) {
                setSelectedTicket((prevTicket: any) => {
                  if (!prevTicket) return null;
                  const messageExists = prevTicket.ticket_messages?.some((m: any) => m.id === newMessage.id);
                  if (messageExists) return prevTicket;
                  return {
                    ...prevTicket,
                    ticket_messages: [...(prevTicket.ticket_messages || []), newMessage]
                  };
                });
              }

              if (newMessage.sender === 'admin') {
                triggerHaptic('success');
              }

              // Update the ticket status in the list
              return prev.map(t => t.id === newMessage.ticket_id ? { ...t, status: newMessage.sender === 'admin' ? 'answered' : t.status, updated_at: newMessage.created_at } : t);
            }
            return prev;
          });
        }
      )
      .subscribe();
      channelsRef.current.push(messagesChannel);

    // Notifications real-time updates (for both bot and miniapp)
    const notificationsChannel = supabase
      .channel(`user-notifications-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          console.log('MiniApp: Notification update received:', payload.eventType);
          if (payload.eventType === 'INSERT') {
            const newNotif = toClientNotification(payload.new as MiniAppNotification);
            setNotifications(prev => [newNotif, ...prev]);
            triggerHaptic('light');
          } else if (payload.eventType === 'UPDATE') {
            const updatedNotif = toClientNotification(payload.new as MiniAppNotification);
            setNotifications(prev => prev.map(n => n.id === updatedNotif.id ? { ...n, ...updatedNotif } : n));
          } else if (payload.eventType === 'DELETE') {
            setNotifications(prev => prev.filter(n => n.id !== payload.old.id));
          }
        }
      )
      .subscribe();
      channelsRef.current.push(notificationsChannel);

    }

    setupRealTimeSubscription();

    return () => {
      active = false;
      console.log('MiniApp: Unsubscribing from real-time updates');
      
      // Clear any pending debounce timers to prevent memory leaks
      if (debouncedFetchInitialDataRef.current) {
        clearTimeout(debouncedFetchInitialDataRef.current);
        debouncedFetchInitialDataRef.current = null;
      }
      
      // Properly unsubscribe from all channels
      if (supabaseRef.current) {
        channelsRef.current.forEach(channel => {
          console.log(`MiniApp: Cleaning up channel ${channel.topic}`);
          supabaseRef.current.removeChannel(channel);
        });
      }
      channelsRef.current = [];
    };
  }, [user?.id, triggerHaptic]);

  // Polling fallback - refresh data every 60 seconds as a safety net, and
  // verify pending deposits in the background so their status updates
  // automatically without the user pressing VERIFY.
  useEffect(() => {
    if (!user?.id) return;

    const interval = setInterval(async () => {
      console.log('MiniApp: Running polling refresh...');
      const pendingDeposits = transactionsRef.current.filter(
        (tx: any) => tx && tx.type === 'add_fund' && tx.status === 'pending'
      );
      for (const tx of pendingDeposits) {
        await verifyPaymentSilently(tx.id);
      }
      fetchData(true);
    }, 60000);

    return () => clearInterval(interval);
  }, [user?.id, fetchData, verifyPaymentSilently]);

  const handleTabChange = useCallback((tab: string, pushToHistory = true) => {
    if (pushToHistory && activeTab !== tab) {
      setNavHistory(prev => [...prev, activeTab]);
    }
    setActiveTab(tab);
    setShowAddFundsForm(false);
    triggerHaptic('light');
    
    // Fetch tab-specific data lazily - use refs to access current state
    if (['account', 'support', 'orders'].includes(tab)) {
      // If we don't have essential data for the tab, don't fetch silently so we show a skeleton
      const isSilent = 
        (tab === 'account' && gatewaysRef.current.length > 0) || 
        (tab === 'support' && ticketsRef.current.length > 0) || 
        (tab === 'orders' && (ordersRef.current.length > 0 || transactionsRef.current.length > 0));
        
      // Small delay to ensure smooth transition before fetching
      setTimeout(() => fetchTabSpecificData(tab, isSilent), 100);
    }
  }, [activeTab, triggerHaptic, fetchTabSpecificData]);

  const handleSignOut = useCallback(async () => {
    try {
      await fetch('/api/app/auth/logout', { method: 'POST' });
    } catch {
      // Continue with local cleanup even if the request fails.
    }
    setUser(null);
    setActiveTab('home');
    setNavHistory([]);
    window.location.reload();
  }, []);

  const hasInitializedRef = useRef(false);

  useEffect(() => {
    if (hasInitializedRef.current) return;
    
    const initWebApp = async () => {
      let WebApp: any = null;
      try {
        console.log('MiniApp: Initializing WebApp...');
        WebApp = await getWebApp();

        let shouldContinueWithoutWebApp = false;

        if (!WebApp || !WebApp.initData) {
          console.warn('MiniApp: No WebApp or initData found.');
          if (process.env.NODE_ENV === 'test') {
            console.warn('MiniApp: test mode detected, continuing without Telegram WebApp redirect.');
            shouldContinueWithoutWebApp = true;
          } else {
            try {
              const sessionRes = await fetch('/api/app/auth/session', { cache: 'no-store' });
              const sessionData = await sessionRes.json();
              if (sessionData?.authenticated) {
                console.log('MiniApp: Website session found, continuing in cookie mode.');
                shouldContinueWithoutWebApp = true;
              } else {
                setAuthRequired(true);
                return;
              }
            } catch {
              setAuthRequired(true);
              return;
            }
          }
        }

        if (WebApp && !shouldContinueWithoutWebApp) {
          WebApp.ready();
          WebApp.expand();

          // Check for start_param (deep linking)
          const startParam = WebApp.initDataUnsafe?.start_param;
          if (startParam) {
            console.log('MiniApp: Found start_param:', startParam);
            if (startParam === 'services') handleTabChange('services');
            else if (startParam === 'orders' || startParam === 'history') handleTabChange('orders');
            else if (startParam === 'support' || startParam === 'tickets') handleTabChange('support');
            else if (startParam === 'account') handleTabChange('account');
            else if (startParam === 'refills') handleTabChange('orders');
            else if (startParam === 'favorites') {
              handleTabChange('services');
              setShowFavoritesOnly(true);
            } else if (startParam.startsWith('svc_')) {
              const svcId = parseInt(startParam.replace('svc_', ''));
              if (!isNaN(svcId)) {
                setSelectedServiceId(svcId);
                handleTabChange('services');
              }
            }
          }
        }

        console.log('MiniApp: Fetching initial data...');
        await fetchData();
        hasInitializedRef.current = true;
        console.log('MiniApp: WebApp initialized successfully');
      } catch (err) {
        console.error('Error initializing WebApp:', err);
        if (WebApp?.initData) {
          router.push('/miniapp/open-in-telegram');
        } else {
          setAuthRequired(true);
        }
      }
    };

    initWebApp();
  }, [getWebApp, handleTabChange, router, fetchData]);

  const handleAuthenticated = useCallback(async () => {
    setAuthRequired(false);
    hasInitializedRef.current = true;
    try {
      await fetchData();
    } catch (err) {
      console.error('Post-auth data fetch failed:', err);
      setAuthRequired(true);
    }
  }, [fetchData]);

  const handleRefreshUser = useCallback(async () => {
    await fetchInitialData(true);
  }, [fetchInitialData]);

  // Sync theme to document class
  useEffect(() => {
    if (typeof window !== "undefined") {
      document.documentElement.classList.toggle('dark', theme === 'dark');
      try {
        localStorage.setItem('bp_theme', theme);
      } catch (e) {}
    }
  }, [theme]);

  const handleBack = useCallback(() => {
    if (showTicketModal) {
      setShowTicketModal(false);
      triggerHaptic('light');
    } else if (showAddFundsForm) {
      setShowAddFundsForm(false);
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
  }, [showTicketModal, showAddFundsForm, selectedTicket, selectedService, navHistory, activeTab, triggerHaptic]);

  // Handle Telegram BackButton
  useEffect(() => {
    const syncBackButton = async () => {
      const WebApp = await getWebApp();
      if (!WebApp || !WebApp.BackButton) return;

      const shouldShow = navHistory.length > 0 || 
                         activeTab !== 'home' || 
                         !!selectedService || 
                         !!selectedTicket || 
                         showTicketModal ||
                         showAddFundsForm;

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
  }, [navHistory, activeTab, selectedService, selectedTicket, showTicketModal, showAddFundsForm, handleBack, getWebApp]);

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

  const handleAddFunds = async () => {
    handleTabChange('account');
    setShowAddFundsForm(true);
    triggerHaptic('medium');
  };

  const toggleFavorite = async (serviceId: number) => {
    try {
      const WebApp = await getWebApp();
      const res = await fetch('/api/miniapp/user/favorites', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp?.initData || ''
        },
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
    const code = orderFormData.promo_code;
    if (!code) return;

    setIsValidatingPromo(true);
    setPromoError(null);
    try {
      const WebApp = await getWebApp();
      
      // Create an AbortController for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout
      
      try {
        const res = await fetch('/api/miniapp/promo/validate', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'x-telegram-init-data': WebApp?.initData || ''
          },
          body: JSON.stringify({ code }),
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        const data = await res.json();
        if (res.ok) {
          setAppliedPromo(data.promo);
          setPromoError(null);
          triggerHaptic('success');
        } else {
          const errorMsg = data.error || 'Invalid promo code';
          setPromoError(errorMsg);
          triggerHaptic('error');
          console.error('Promo validation failed:', errorMsg);
        }
      } catch (error: any) {
        clearTimeout(timeoutId);
        let errorMsg = 'Failed to validate promo';
        if (error.name === 'AbortError') {
          errorMsg = 'Promo validation took too long. Please try again.';
        }
        setPromoError(errorMsg);
        triggerHaptic('error');
        console.error('Promo validation error:', error);
      }
    } catch (error) {
      alert('Failed to validate promo');
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handlePlaceOrder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedService || orderInProgressRef.current) return;

    orderInProgressRef.current = true;
    setIsOrdering(true);
    setValidationError(null);

    try {
      const WebApp = await getWebApp();
      const idempotencyKey = newIdempotencyKey(user?.id);
      
      // Calculate pre-order estimate (including promo)
      const rate = selectedService.rate_per_1000_base * (1 + (getEffectiveMarkup(selectedService) / 100));
      const qty = (selectedService.type || '').toLowerCase().includes('comments') 
        ? (orderFormData.details?.comments?.split('\n').filter((c: string) => c.trim()).length || 0)
        : (orderFormData.quantity || 0);
      const baseCostUSD = (rate / 1000) * qty;
      let estimatedCostUSD = orderFormData.runs > 0 ? baseCostUSD * orderFormData.runs : baseCostUSD;

      // Apply promo discount to estimate if present BEFORE balance check
      if (appliedPromo) {
        if (appliedPromo.type === 'percent') {
          estimatedCostUSD = estimatedCostUSD * (1 - (appliedPromo.discount_value / 100));
        } else if (appliedPromo.type === 'fixed') {
          estimatedCostUSD = Math.max(0, estimatedCostUSD - appliedPromo.discount_value);
        }
      }

      const _userCurrency = user?.currency || 'USD';
      if (!termsAccepted) {
        setValidationError('You must accept the Terms of Service to place an order.');
        triggerHaptic('error');
        return;
      }
      
      const res = await fetch('/api/miniapp/orders', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp?.initData || ''
        },
        body: JSON.stringify({
          serviceId: selectedService.id,
          link: orderFormData.link,
          quantity: orderFormData.quantity,
          promo_code: appliedPromo?.code || orderFormData.promo_code,
          runs: orderFormData.runs > 0 ? orderFormData.runs : undefined,
          interval: orderFormData.interval > 0 ? orderFormData.interval : undefined,
          details: orderFormData.details,
          idempotencyKey,
          termsAccepted
        })
      });

      const data = await res.json();
      if (res.ok) {
        triggerHaptic('success');
        
        // Handle both single order and drip-feed (multiple orders)
        const isdrip = data.drip_schedule && Array.isArray(data.drip_schedule);
        const orderId = data.order_id || (data.order_ids?.[0]); // Single or first drip order
        
        // Use actual charge from backend if available, fallback to converted estimate
        const finalPrice = data.charge 
          ? { amount: data.charge, currency: data.currency || user?.currency || 'USD' }
          : getPrice(estimatedCostUSD, 'USD');



        // Set last order for success modal
        setLastOrder({
          id: orderId,
          service: selectedService.name,
          quantity: orderFormData.quantity,
          cost: finalPrice.amount,
          currency: finalPrice.currency,
          isDrip: isdrip,
          dripSchedule: isdrip ? data.drip_schedule : undefined,
          totalRuns: isdrip ? data.total_runs : undefined
        });
        
        setShowSuccessModal(true);
        
        // Reset form
        setOrderFormData({ 
          link: '', 
          quantity: 0, 
          promo_code: '', 
          runs: 0, 
          interval: 0,
          details: {}
        });
        setAppliedPromo(null);

        // CRITICAL: Immediately update balance and order state, then sync with server
        // This ensures UI updates instantly while real-time subscriptions handle server state
        
        // 1. Update local state with the new order immediately
        setOrders(prev => {
          const exists = prev.some(o => o.id === orderId);
          if (exists) return prev;
          const newOrder: any = {
            id: orderId,
            user_id: user?.id,
            service_id: selectedService.id,
            services: selectedService,
            link: orderFormData.link || orderFormData.details?.username || '',
            quantity: orderFormData.quantity,
            status: 'pending',
            charge: finalPrice.amount,
            charge_usd: data.charge_usd || finalPrice.amount,
            currency: finalPrice.currency,
            start_count: 0,
            remaining: orderFormData.quantity,
            created_at: new Date().toISOString(),
            refill_status: 'none',
            refill_expiry: null
          };
          return [newOrder, ...prev];
        });
        
        // 2. Immediately update user balance locally (authoritative, USD)
        const deductUsd = data.charge_usd ? Number(data.charge_usd) : (() => {
          const currency = finalPrice.currency || (user?.currency || 'USD');
          const amt = Number(finalPrice.amount) || 0;
          if (currency !== 'USD') {
            const rate = Array.isArray(fxRates) ? fxRates.find((r: any) => r?.target_currency === currency) : null;
            if (rate && typeof rate.rate === 'number' && rate.rate > 0) {
              return amt / rate.rate;
            }
          }
          return amt;
        })();

        setUser(prev => {
          if (!prev) return null;
          return {
            ...prev,
            balance: Math.max(0, prev.balance - deductUsd)
          };
        });
        
        // 4. Sync with server immediately (CRITICAL: this ensures balance deduction is persisted)
        console.log('MiniApp: Order placed, syncing with server...');
        try {
          await fetchInitialData(true);
          console.log('MiniApp: Balance and order synced with server');
        } catch (syncError) {
          console.error('MiniApp: Sync error after order placement:', syncError);
          // Retry sync after brief delay
          setTimeout(() => {
            console.log('MiniApp: Retrying sync...');
            fetchInitialData(true);
          }, 500);
        }
        
        
        handleTabChange('orders');
      } else {
        const errorMessage = data.error || data.message || 'Failed to place order';
        
        // Special handling for link exclusivity violation
        if (data.code === 'LINK_EXCLUSIVITY_VIOLATION') {
          setValidationError(`${errorMessage} View it in your Orders to track progress.`);
        } else {
          setValidationError(errorMessage);
        }
        
        triggerHaptic('error');
      }
    } catch (error) {
      console.error('Order placement error:', error);
      setValidationError('Error placing order. Please check your connection.');
    } finally {
      setIsOrdering(false);
      orderInProgressRef.current = false;
    }
  };

  const handleCurrencyChange = useCallback(async (currency: string) => {
    if (!user || isUpdatingCurrency) return;
    setIsUpdatingCurrency(true);
    setCurrencyError(null);
    try {
      const WebApp = await getWebApp();
      
      // Make all updates atomically - fetch FX rates first, then update everything together
      const fxRes = await fetch('/api/miniapp/init?t=' + Date.now(), {
        headers: { 'x-telegram-init-data': WebApp?.initData || '' }
      });
      
      const currencyRes = await fetch('/api/miniapp/user/currency', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp?.initData || ''
        },
        body: JSON.stringify({ currency })
      });

      const currencyData = await currencyRes.json();
      if (currencyRes.ok && currencyData.success) {
        // Get fresh FX rates before updating state to prevent price flicker
        if (fxRes.ok) {
          const fxData = await fxRes.json();
          // Update all state at once - atomic update prevents rendering mid-conversion
          setFxRates(fxData.fxRates || []);
        }
        
        triggerHaptic('success');
        // Update user state with full object from server
        if (currencyData.user) {
          setUser(currencyData.user);
        } else {
          setUser(prev => prev ? { ...prev, currency } : null);
        }
        
        // Full data refresh after atomic updates are complete
        setTimeout(() => {
          fetchData();
        }, 300);
      } else {
        const errorMsg = currencyData.error || 'Failed to update currency';
        setCurrencyError(errorMsg);
        triggerHaptic('error');
        console.error('Currency change failed:', errorMsg);
      }
    } catch (error: any) {
      const errorMsg = error.message || 'Error updating currency. Please try again.';
      setCurrencyError(errorMsg);
      console.error('Currency update error:', error);
      triggerHaptic('error');
    } finally {
      setIsUpdatingCurrency(false);
    }
  }, [user, isUpdatingCurrency, getWebApp, triggerHaptic, fetchData]);

  useEffect(() => {
    if (user && !user.currency && !isUpdatingCurrency) {
      // Deferred past the commit: the default-currency command mutates a lot of
      // state, and doing it synchronously here would cascade re-renders before
      // the current one has even painted.
      const timer = window.setTimeout(() => {
        handleCurrencyChange('USD');
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [user, handleCurrencyChange, isUpdatingCurrency]);

  const handleUpdateConsent = async (accepted: boolean) => {
    if (!user || isUpdatingConsent) return;
    
    // Optimistic update
    setTermsAccepted(accepted);
    setIsUpdatingConsent(true);
    
    try {
      const WebApp = await getWebApp();
      const res = await fetch('/api/miniapp/user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp?.initData || ''
        },
        body: JSON.stringify({ 
          terms_accepted: accepted,
          ndpr_consent: accepted // Assume NDPR consent is tied to terms for now
        })
      });

      if (!res.ok) {
        // Rollback on error
        setTermsAccepted(!accepted);
        const data = await res.json();
        console.error('Failed to update consent:', data.error);
      } else {
        triggerHaptic('success');
      }
    } catch (error) {
      console.error('Consent update error:', error);
      setTermsAccepted(!accepted);
    } finally {
      setIsUpdatingConsent(false);
    }
  };

  const handleOrderAction = async (orderId: string, action: 'cancel' | 'refill') => {
    // Ref guard: state hasn't flushed on the first click, so a fast
    // double-click would fire the request twice.
    if (orderActionsRef.current.has(orderId)) return;
    setOrderActionError(null);
    
    try {
      const WebApp = await getWebApp();
      triggerHaptic('medium');

      // Destructive action: confirm before spending the request.
      if (action === 'cancel') {
        const confirmed = await new Promise<boolean>((resolve) => {
          if (WebApp?.showConfirm) {
            WebApp.showConfirm('Cancel this order?', (ok: boolean) => resolve(!!ok));
          } else {
            resolve(window.confirm('Cancel this order?'));
          }
        });
        if (!confirmed) return;
      }

      orderActionsRef.current.add(orderId);
      
      const response = await fetch(`/api/miniapp/orders/${orderId}/action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp?.initData || ''
        },
        body: JSON.stringify({ action })
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.success === false) {
        const msg = result?.error || result?.message || 'Action failed';
        setOrderActionError(msg);
        throw new Error(msg);
      }

      triggerHaptic('success');
      if (WebApp && WebApp.showAlert) {
        WebApp.showAlert(result.message || `Order ${action} request submitted!`);
      } else {
        alert(result.message || `Order ${action} request submitted!`);
      }
    } catch (err: any) {
      triggerHaptic('error');
      const errMsg = err.message || 'Order action failed';
      if (!orderActionError) {
        setOrderActionError(errMsg);
      }
      const WebApp = await getWebApp();
      if (WebApp && WebApp.showAlert) {
        WebApp.showAlert(errMsg);
      } else {
        alert(errMsg);
      }
    } finally {
      orderActionsRef.current.delete(orderId);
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
          'x-telegram-init-data': WebApp?.initData || ''
        },
        body: JSON.stringify({ message: replyMessage })
      });

      if (res.ok) {
        const newMessage = await res.json();
        triggerHaptic('success');
        
        const updateTicket = (t: any) => {
          // Preserve all existing ticket fields while updating messages and status
          return {
            ...t,
            ticket_messages: [...(t.ticket_messages || []), newMessage],
            status: t.status === 'closed' ? 'open' : t.status,
            updated_at: new Date().toISOString()
            // All other fields (id, subject, category, user_id, created_at, etc) are preserved via spread
          };
        };

        setSelectedTicket((prev: any) => prev ? updateTicket(prev) : null);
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
          'x-telegram-init-data': WebApp?.initData || ''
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

  const _paymentAmountUSD = useMemo(() => {
    if (!user?.currency || user.currency === 'USD') return paymentAmount;
    const rates = Array.isArray(fxRates) ? fxRates : [];
    const rate = rates.find((r: any) => r && r.target_currency === user.currency)?.rate || 1;
    return paymentAmount / rate;
  }, [paymentAmount, user?.currency, fxRates]);

  const handleCreateInvoice = async (amountOverride?: number, currencyOverride?: string) => {
    const finalAmount = amountOverride !== undefined ? amountOverride : paymentAmount;
    const finalCurrency = currencyOverride || user?.currency || 'USD';

    // Calculate USD value for validation
    let finalAmountUSD = finalAmount;
    if (finalCurrency !== 'USD') {
      const rates = Array.isArray(fxRates) ? fxRates : [];
      const rate = rates.find((r: any) => r && r.target_currency === finalCurrency)?.rate || 1;
      finalAmountUSD = finalAmount / rate;
    }

    if (isCreatingInvoice || finalAmountUSD < 0.1 || !selectedGateway) return;
    setIsCreatingInvoice(true);
    setInvoiceError(null);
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
          amount: finalAmount,
          currency: finalCurrency,
          gateway: selectedGateway
        })
      });

      const data = await res.json();
      if (res.ok && data.success && data.paymentUrl) {
        triggerHaptic('success');
        console.log('Redirecting to payment URL:', data.paymentUrl);
        
        // Use a small delay before redirecting to allow state to settle
        setTimeout(() => {
          if (WebApp && typeof WebApp.openLink === 'function') {
            console.log('Opening link via WebApp.openLink');
            (WebApp as any).openLink(data.paymentUrl, { try_browser: true });
          } else {
            console.log('Opening link via window.open');
            window.open(data.paymentUrl, '_blank');
          }
        }, 100);

        // Show a helpful alert in case the browser blocks the popup
        if (WebApp && WebApp.showAlert) {
          WebApp.showAlert('Redirecting to secure payment portal. If the page does not open automatically, please check your browser settings or try again.');
        }

        // Refresh transactions to show the new pending one
        fetchData();
      } else {
        // Detailed error message if available
        let errorMsg = data.error || 'Failed to create payment invoice';
        if (data.details) {
          if (typeof data.details === 'object') {
            const detailsStr = Object.entries(data.details)
              .map(([key, val]) => `${key}: ${val}`)
              .join(', ');
            errorMsg += ` (${detailsStr})`;
          } else {
            errorMsg += ` (${data.details})`;
          }
        }
        setInvoiceError(errorMsg);
        triggerHaptic('error');
        console.error('Invoice creation failed:', errorMsg, data);
      }
    } catch (error: any) {
      const errorMsg = error.message || 'An unexpected error occurred. Please try again.';
      setInvoiceError(errorMsg);
      console.error('Payment creation error:', error);
      triggerHaptic('error');
    } finally {
      setIsCreatingInvoice(false);
    }
  };

  const handleCheckPaymentStatus = useCallback(async (transactionId: string) => {
    if (isCheckingPayment) return;
    setIsCheckingPayment(true);
    try {
      const WebApp = await getWebApp();
      triggerHaptic('medium');
      
      const res = await fetch('/api/miniapp/payments/check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp?.initData || ''
        },
        body: JSON.stringify({ transactionId })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        if (data.status === 'success') {
          triggerHaptic('success');
          if (WebApp && WebApp.showAlert) {
            WebApp.showAlert(data.message);
          } else {
            alert(data.message);
          }
          fetchData(); // Refresh balance and transactions
        } else if (data.status === 'failed') {
          triggerHaptic('error');
          if (WebApp && WebApp.showAlert) {
            WebApp.showAlert(data.message);
          } else {
            alert(data.message);
          }
          fetchData();
        } else {
          triggerHaptic('selection');
          if (WebApp && WebApp.showAlert) {
            WebApp.showAlert(data.message);
          } else {
            alert(data.message);
          }
        }
      } else {
        triggerHaptic('error');
        alert(data.error || 'Failed to check payment status');
      }
    } catch (error) {
      console.error('Payment check error:', error);
      triggerHaptic('error');
    } finally {
      setIsCheckingPayment(false);
    }
  }, [getWebApp, triggerHaptic, fetchData, isCheckingPayment]);

  // Handle automatic payment verification when redirected back from gateway
  useEffect(() => {
    const initData = async () => {
      const orderId = searchParams.get('order_id');
      if (orderId && user) {
        console.log('MiniApp: Detected order_id in URL, checking payment status:', orderId);
        handleCheckPaymentStatus(orderId);
        
        // Clean up URL to prevent re-checks on refresh
        const newUrl = window.location.pathname;
        window.history.replaceState({}, '', newUrl);
        return;
      }

      // Also check start_param for order_id (from Telegram deep links)
      const WebApp = await getWebApp();
      const startParam = WebApp?.initDataUnsafe?.start_param;
      if (startParam?.startsWith('order_id_') && user) {
        const orderIdFromParam = startParam.replace('order_id_', '');
        console.log('MiniApp: Detected order_id in start_param, checking payment status:', orderIdFromParam);
        handleCheckPaymentStatus(orderIdFromParam);
      }
    };

    initData();
  }, [searchParams, user, handleCheckPaymentStatus, getWebApp]);

  const getPrice = useCallback((amount: number, fromCurrency: string = 'USD', includeSpread: boolean = false, allowUSDfallback: boolean = false, targetCurrencyOverride?: string) => {
    if (!user) return { amount, currency: fromCurrency };
    const targetCurrency = targetCurrencyOverride || user?.currency || 'USD';

    // Ensure amount is a number to prevent precision issues or NaN comparisons
    const numericAmount = Number(amount) || 0;

    // If currencies are the same, return as is to avoid spread application or rounding issues
    if (fromCurrency === targetCurrency) return { amount: numericAmount, currency: targetCurrency };

    const rates = Array.isArray(fxRates) && fxRates.length > 0 ? fxRates : [];

    // 1. Convert source to USD
    let amountInUSD = numericAmount;
    if (fromCurrency !== 'USD') {
      const fromRate = rates.find((r: any) => r && r.target_currency === fromCurrency);
      if (fromRate && typeof fromRate.rate === 'number' && fromRate.rate > 0) {
        // The forward leg applies spread (rate * (1 + spread)), so when spread is
        // requested the unwind must divide by the same effective rate or the two
        // directions stop matching.
        const fromSpreadMultiplier = includeSpread ? (1 + ((fromRate.spread_pct || 0) / 100)) : 1;
        amountInUSD = numericAmount / (fromRate.rate * fromSpreadMultiplier);
      } else if (fromRate && (!fromRate.rate || fromRate.rate <= 0)) {
        console.warn(`Invalid FX rate for ${fromCurrency}:`, fromRate);
        return { amount: numericAmount, currency: 'USD' };
      }
    }

    // 2. Convert USD to target
    if (targetCurrency === 'USD') return { amount: amountInUSD, currency: 'USD' };

    const targetRate = rates.find((r: any) => r && r.target_currency === targetCurrency);
    if (!targetRate || !targetRate.rate || typeof targetRate.rate !== 'number' || targetRate.rate <= 0) {
      if (allowUSDfallback) {
        return { amount: amountInUSD, currency: 'USD' };
      } else {
        // Prevent accidental orders if this is used for balance check
        console.warn(`Missing or invalid FX rate for ${targetCurrency}:`, targetRate, 'Rates available:', rates.length);
        
        // Return a very high amount to fail balance checks gracefully (prevents unintended orders)
        // But use a slightly smaller number than MAX_SAFE_INTEGER to avoid potential precision issues in some JS engines
        return {
          amount: 999999999, 
          currency: targetCurrency,
          error: 'rates_unavailable'
        };
      }
    }

    const spreadMultiplier = includeSpread ? (1 + ((targetRate.spread_pct || 0) / 100)) : 1;
    const converted = amountInUSD * targetRate.rate * spreadMultiplier;
    return { amount: converted, currency: targetCurrency };
  }, [user, fxRates]);

  const allowedCurrencies = useMemo(() => {
    let list: string[] = ['USD'];
    if (Array.isArray(fxRates)) {
      const otherCurrencies = fxRates.filter(r => r && r.target_currency).map((r: any) => r.target_currency);
      list = [...list, ...otherCurrencies];
    }
    return Array.from(new Set(list)); // Remove duplicates
  }, [fxRates]);

  const normalizedOrders = useMemo(() => {
    if (!Array.isArray(orders)) return [];
    
    // Create a map for faster service lookup
    const serviceMap = new Map();
    if (Array.isArray(services)) {
      services.forEach(s => serviceMap.set(s.id, s));
    }

    return [...orders]
      .filter(Boolean)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map(o => {
        let status = (o.status || 'pending').toLowerCase();
        // Normalize common status variations
        if (['in_progress', 'inprogress', 'processing'].includes(status)) status = 'processing';
        if (['canceled', 'cancelled'].includes(status)) status = 'cancelled';
        if (['completed', 'complete', 'done', 'finished'].includes(status)) status = 'completed';
        
        // Always try to find latest service info to ensure names/icons are up to date
        let orderWithService = { ...o, status };
        if (orderWithService.service_id) {
          const service = serviceMap.get(orderWithService.service_id);
          if (service) {
            orderWithService.services = service;
          }
        }
        return orderWithService;
      });
  }, [orders, services]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return normalizedOrders;
    if (orderFilter === 'refills') return normalizedOrders.filter(o => o.refill_status && o.refill_status !== 'none' && o.refill_status !== 'null');
    return normalizedOrders.filter(o => {
      const status = (o.status || '').toLowerCase();
      const filter = orderFilter.toLowerCase();
      
      if (filter === 'completed') return isCompleted(status);
      if (filter === 'in_progress') return ['pending', 'processing', 'in_progress', 'inprogress', 'awaiting', 'refilling'].includes(status);
      if (filter === 'canceled') return ['canceled', 'cancelled', 'failed', 'error', 'refunded'].includes(status);
      if (filter === 'pending') return status === 'pending';
      if (filter === 'processing') return status === 'processing';
      if (filter === 'partial') return status === 'partial';
      
      return status === filter;
    });
  }, [normalizedOrders, orderFilter]);

  const filteredServices = useMemo(() => {
    if (!services || !Array.isArray(services)) {
      console.warn('MiniApp: Services is not an array', services);
      return [];
    }
    
    if (services.length === 0) {
      console.log('MiniApp: No services to filter');
      return [];
    }

    const result = services.filter(s => {
      if (!s || !s.id) return false;

      // Resolve IDs for reliable matching
      const sCategoryId = s.category_id || s.categories?.id;
      
      // Resolve platform ID - check service first, then fallback to its category's platform
      const sPlatformId = s.platform_id || s.platforms?.id || s.categories?.platform_id;

      // Resolve category name for filtering and search
      const dbCat = dbCategories?.find(c => String(c.id) === String(sCategoryId));
      const categoryName = dbCat?.name || s.categories?.name || s.category || '';

      // 1. Search Match
      const matchesSearch = !searchQuery || 
        (s.name && s.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (categoryName && categoryName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (s.id && String(s.id).includes(searchQuery));
      
      // 2. Platform Match
      const matchesPlatform = !selectedPlatformId || 
                             selectedCategory === 'Favorites' ||
                             String(sPlatformId) === String(selectedPlatformId);
      
      // 3. Category Match
      let matchesCategory = false;
      const isAll = !selectedCategory || selectedCategory === 'all';
      
      if (selectedCategory === 'Favorites') {
        matchesCategory = favorites.includes(s.id);
      } else {
        const matchesName = selectedCategory && categoryName.trim().toLowerCase() === selectedCategory.trim().toLowerCase();
        const matchesId = selectedCategory && String(sCategoryId) === String(selectedCategory);
        matchesCategory = Boolean(isAll || matchesName || matchesId);
      }

      // 4. Favorites Toggle
      const matchesFavorite = !showFavoritesOnly || favorites.includes(s.id);
      
      // 5. Active Status
      const isActive = s.is_active !== false;

      return matchesSearch && matchesPlatform && matchesCategory && matchesFavorite && isActive;
    });

    return result;
  }, [services, searchQuery, selectedPlatformId, selectedCategory, showFavoritesOnly, favorites, dbCategories]);

  const sortedServices = useMemo(() => {
    if (!filteredServices || !Array.isArray(filteredServices)) return [];
    
    let sorted = [...filteredServices];
    
    try {
      // If no search query, apply grouping logic
      if (!searchQuery) {
        sorted.sort((a, b) => {
          if (!a || !b) return 0;

          const platA = dbPlatforms?.find(p => String(p.id) === String(a.platform_id)) || a.platforms;
          const platB = dbPlatforms?.find(p => String(p.id) === String(b.platform_id)) || b.platforms;

          const sortA = platA?.sort_order ?? 0;
          const sortB = platB?.sort_order ?? 0;
          if (sortA !== sortB) return sortA - sortB;
          
          const platNameA = platA?.name || '';
          const platNameB = platB?.name || '';
          if (platNameA !== platNameB) return platNameA.localeCompare(platNameB);

          const catA = dbCategories?.find(c => String(c.id) === String(a.category_id)) || a.categories;
          const catB = dbCategories?.find(c => String(c.id) === String(b.category_id)) || b.categories;

          const cSortA = catA?.sort_order ?? 0;
          const cSortB = catB?.sort_order ?? 0;
          if (cSortA !== cSortB) return cSortA - cSortB;

          const catNameA = catA?.name || a.category || '';
          const catNameB = catB?.name || b.category || '';
          if (catNameA !== catNameB) return catNameA.localeCompare(catNameB);

          const effectiveSort = sortBy === 'default' ? (catA?.default_sort || 'default') : sortBy;

          switch (effectiveSort) {
            case 'price_asc': {
              const priceA = (a.rate_per_1000_base || 0) * (1 + (getEffectiveMarkup(a) / 100));
              const priceB = (b.rate_per_1000_base || 0) * (1 + (getEffectiveMarkup(b) / 100));
              return priceA - priceB;
            }
            case 'price_desc': {
              const priceA_desc = (a.rate_per_1000_base || 0) * (1 + (getEffectiveMarkup(a) / 100));
              const priceB_desc = (b.rate_per_1000_base || 0) * (1 + (getEffectiveMarkup(b) / 100));
              return priceB_desc - priceA_desc;
            }
            case 'popularity':
              return (b.popularity || 0) - (a.popularity || 0);
            case 'speed':
              return (a.eta_hint || '').localeCompare(b.eta_hint || '');
            case 'default': {
              const sSortA = a.sort_order ?? 0;
              const sSortB = b.sort_order ?? 0;
              if (sSortA !== sSortB) return sSortA - sSortB;
              return a.id - b.id;
            }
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
        default:
          sorted.sort((a, b) => {
            if (!a || !b) return 0;
            return (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id;
          });
          break;
      }
    } catch (err) {
      console.error('MiniApp: Error sorting services', err);
    }

    return sorted;
  }, [filteredServices, sortBy, searchQuery, dbPlatforms, dbCategories]);

  const isLinkValid = useCallback((link: string, label: string = '') => {
    if (!link) return false;
    
    const lowerLabel = label.toLowerCase();
    // If the label explicitly asks for a username, handle, or ID, just ensure it's not empty
    if (lowerLabel.includes('username') || lowerLabel.includes('user') || lowerLabel.includes('id') || lowerLabel.includes('handle') || lowerLabel.includes('@')) {
      return link.trim().length > 0;
    }

    try {
      // Relaxed pattern: matches a URL OR a simple username/handle (alphanumeric with some symbols)
      // Updated to support query parameters, base64 padding, and other common URL characters
      const urlPattern = /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([\/\w .?=%&@+\-~:]*)*\/?$/i;
      const usernamePattern = /^[a-zA-Z0-9._@\-]+$/;
      
      const trimmedLink = link.trim();
      return urlPattern.test(trimmedLink) || usernamePattern.test(trimmedLink);
    } catch {
      return false;
    }
  }, []);

  const canPlaceOrder = useMemo(() => {
     if (!selectedService || !user) return false;

     const fieldLabel = selectedService?.field_labels?.link || 'Target Link';
     
     // For comments services, validate that at least one comment is provided
     const isCommentsService = (selectedService.type || '').toLowerCase().includes('comments');
     const hasValidComments = isCommentsService 
       ? (orderFormData.details?.comments?.split('\n').filter((c: string) => c.trim()).length || 0) > 0
       : true;
     
     const hasRequiredFields = !!(
       orderFormData.link &&
       isLinkValid(orderFormData.link, fieldLabel) &&
       (orderFormData.quantity || isCommentsService) &&
       hasValidComments
     );

     if (!hasRequiredFields || !termsAccepted) return false;

    const rate = selectedService.rate_per_1000_base * (1 + (getEffectiveMarkup(selectedService) / 100));
    const qty = (selectedService.type || '').toLowerCase().includes('comments')
      ? (orderFormData.details?.comments?.split('\n').filter((c: string) => c.trim()).length || 0)
      : (orderFormData.quantity || 0);
    const baseCostUSD = (rate / 1000) * qty;
    let estimatedCostUSD = orderFormData.runs > 0 ? baseCostUSD * orderFormData.runs : baseCostUSD;

    // Apply promo discount to estimate if present
    if (appliedPromo) {
      if (appliedPromo.type === 'percent') {
        estimatedCostUSD = estimatedCostUSD * (1 - (appliedPromo.discount_value / 100));
      } else if (appliedPromo.type === 'fixed') {
        estimatedCostUSD = Math.max(0, estimatedCostUSD - appliedPromo.discount_value);
      }
    }

    const userBalanceInUserCurrency = getPrice(Number(user.balance) || 0, 'USD', false).amount;
    const costInUserCurrency = getPrice(estimatedCostUSD, 'USD', false).amount;
    return userBalanceInUserCurrency >= (costInUserCurrency - 0.000001);
  }, [selectedService, orderFormData, isLinkValid, user, getPrice, termsAccepted, appliedPromo]);

  const canSeeProviders = useMemo(() => {
    if (!user || !user.role) return false;
    return user.role === 'owner' || user.role === 'admin';
  }, [user]);

  const balanceMenuRef = useModalDismiss<HTMLDivElement>(showBalanceMenu, () => setShowBalanceMenu(false));
  const successModalRef = useModalDismiss<HTMLDivElement>(showSuccessModal, () => {
    setShowSuccessModal(false);
    setLastOrder(null);
  });
  const notificationsPanelRef = useModalDismiss<HTMLDivElement>(showNotificationsPanel, () => setShowNotificationsPanel(false));

  if (!mounted) return null;

  if (authRequired) {
    return <AuthScreen theme={theme} onAuthed={handleAuthenticated} onToggleTheme={toggleTheme} />;
  }

  if (isInitialLoading) {
    return (
      <div className={`min-h-screen ${theme === 'dark' ? 'bg-[#050505]' : 'bg-gray-50'} flex items-center justify-center relative overflow-hidden transition-colors duration-300`}>
        {/* Background Glows */}
        <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 ${theme === 'dark' ? 'bg-blue-600/20' : 'bg-blue-600/10'} rounded-full blur-[100px] animate-pulse`}></div>
        <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 ${theme === 'dark' ? 'bg-purple-600/10' : 'bg-purple-600/5'} rounded-full blur-[120px] animate-pulse delay-700`}></div>

        <div className="relative z-10 flex flex-col items-center gap-8">
          <div className="relative">
            <div className={`w-20 h-20 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-xl flex items-center justify-center shadow-2xl ${theme === 'dark' ? 'shadow-blue-600/40' : 'shadow-blue-600/20'} ${initError ? '' : 'animate-bounce'}`}>
              <Zap className="w-10 h-10 text-white" />
            </div>
            {!initError && <div className={`absolute -top-2 -right-2 w-6 h-6 bg-green-500 rounded-full border-4 ${theme === 'dark' ? 'border-[#050505]' : 'border-gray-50'} animate-pulse`}></div>}
          </div>
          
          <div className="space-y-3 text-center">
            <h2 className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} uppercase tracking-[0.3em] ${initError ? '' : 'animate-pulse'}`}>BoostPilot</h2>
            {initError ? (
              <div className="space-y-4 px-6">
                <p className={`text-sm font-bold leading-snug ${theme === 'dark' ? 'text-red-400' : 'text-red-600'}`}>
                  {initError}
                </p>
                <button
                  type="button"
                  onClick={() => fetchInitialData(false)}
                  className="h-12 px-8 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black uppercase tracking-[0.2em] transition-all shadow-lg shadow-blue-600/20"
                >
                  Try again
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className={`w-48 h-1 ${theme === 'dark' ? 'bg-white/5' : 'bg-gray-200'} rounded-full overflow-hidden`}>
                  <div className="h-full bg-gradient-to-r from-blue-600 to-purple-600 w-1/3 rounded-full animate-loading"></div>
                </div>
                <span className={`${theme === 'dark' ? 'text-white/20' : 'text-gray-400'} text-[10px] font-black uppercase tracking-[0.4em]`}>Initializing System...</span>
              </div>
            )}
          </div>
        </div>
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
            orders={normalizedOrders}
            totalCompletedOrders={totalCompletedOrders}
            services={services}
            promos={promos}
            announcements={announcements}
            handleTabChange={handleTabChange}
            handleAddFunds={handleAddFunds}
            setSelectedService={setSelectedService}
            setOrderFormData={setOrderFormData}
            getPrice={getPrice}
            triggerHaptic={triggerHaptic}
            HomeSkeleton={HomeSkeleton}
            setShowAnnouncements={setShowAnnouncements}
          />
        );
      case 'services':
        return (
          <ServicesTab 
            theme={theme}
            loading={loadingStates.services && services.length === 0}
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
            canSeeProviders={canSeeProviders}
            ServicesSkeleton={ServicesSkeleton}
            handleTabChange={handleTabChange}
          />
        );
      case 'new-order':
        return (
          <NewOrderTab 
            theme={theme}
            loading={loadingStates.services && services.length === 0}
            dbPlatforms={dbPlatforms}
            dbCategories={dbCategories}
            selectedPlatformId={selectedPlatformId}
            setSelectedPlatformId={setSelectedPlatformId}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            isPlatformCollapsed={isPlatformCollapsed}
            setIsPlatformCollapsed={setIsPlatformCollapsed}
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
            promoError={promoError}
            handlePlaceOrder={handlePlaceOrder}
            canPlaceOrder={canPlaceOrder}
            isOrdering={isOrdering}
            user={user}
            getPrice={getPrice}
            triggerHaptic={triggerHaptic}
            favorites={favorites}
            toggleFavorite={toggleFavorite}
            ServicesSkeleton={ServicesSkeleton}
            handleApplyPromo={handleApplyPromo}
            appliedPromo={appliedPromo}
            isValidatingPromo={isValidatingPromo}
            setAppliedPromo={setAppliedPromo}
            termsAccepted={termsAccepted}
            setTermsAccepted={handleUpdateConsent}
          />
        );
      case 'orders':
        return (
          <OrdersTab 
            theme={theme}
            loading={(loadingStates.orders && orders.length === 0) || (historyView === 'transactions' && loadingStates.transactions && transactions.length === 0)}
            historyView={historyView}
            setHistoryView={setHistoryView}
            orderFilter={orderFilter}
            setOrderFilter={setOrderFilter}
            filteredOrders={filteredOrders}
            transactions={transactions}
            services={services}
            setSelectedService={setSelectedService}
            setOrderFormData={setOrderFormData}
            getPrice={getPrice}
            triggerHaptic={triggerHaptic}
            OrdersSkeleton={OrdersSkeleton}
            handleTabChange={handleTabChange}
            handleOrderAction={handleOrderAction}
            handleCheckPaymentStatus={handleCheckPaymentStatus}
          />
        );
      case 'account':
        return (
          <AccountTab 
            theme={theme}
            loading={(loadingStates.referrals && !referralStats) || (loadingStates.gateways && gateways.length === 0) || (loadingStates.transactions && transactions.length === 0)}
            user={user}
            referralStats={referralStats}
            referralLink={referralLink}
            referralLeaderboard={referralLeaderboard}
            referralConfig={referralConfig}
            notificationsEnabled={notificationsEnabled}
            setNotificationsEnabled={setNotificationsEnabled}
            selectedLanguage={selectedLanguage}
            setSelectedLanguage={setSelectedLanguage}
            toggleTheme={toggleTheme}
            allowedCurrencies={allowedCurrencies}
            handleCurrencyChange={handleCurrencyChange}
            isUpdatingCurrency={isUpdatingCurrency}
            handleAddFunds={handleAddFunds}
            handleTabChange={handleTabChange}
            getPrice={getPrice}
            fxRates={fxRates}
            triggerHaptic={triggerHaptic}
            AccountSkeleton={AccountSkeleton}
            paymentAmount={paymentAmount}
            setPaymentAmount={setPaymentAmount}
            selectedGateway={selectedGateway}
            setSelectedGateway={setSelectedGateway}
            gateways={gateways}
            gatewaysConfig={gatewaysConfig}
            isCreatingInvoice={isCreatingInvoice}
            handleCreateInvoice={handleCreateInvoice}
            handleCheckPaymentStatus={handleCheckPaymentStatus}
            showAddFundsForm={showAddFundsForm}
            setShowAddFundsForm={setShowAddFundsForm}
            setShowBalanceMenu={setShowBalanceMenu}
            transactions={transactions}
            setHistoryView={setHistoryView}
            announcements={announcements}
            showAnnouncements={showAnnouncements}
            setShowAnnouncements={setShowAnnouncements}
            currencyError={currencyError}
            invoiceError={invoiceError}
            refreshUser={handleRefreshUser}
          />
        );
      case 'support':
        return (
          <SupportTab 
            theme={theme}
            loading={loadingStates.tickets}
            tickets={tickets}
            setShowTicketModal={setShowTicketModal}
            setSelectedTicket={setSelectedTicket}
            triggerHaptic={triggerHaptic}
            SupportSkeleton={SupportSkeleton}
            selectedTicket={selectedTicket}
            replyMessage={replyMessage}
            setReplyMessage={setReplyMessage}
            handleSendReply={handleSendReply}
            isSendingReply={isSendingReply}
            showTicketModal={showTicketModal}
            ticketFormData={ticketFormData}
            setTicketFormData={setTicketFormData}
            handleCreateTicket={handleCreateTicket}
            isCreatingTicket={isCreatingTicket}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className={`min-h-screen bg-background text-foreground pb-24 md:pb-0 md:pl-72 transition-colors duration-500 ease-in-out ${theme === 'dark' ? 'dark' : ''}`}>
      <aside className={`hidden md:flex fixed inset-y-0 left-0 w-72 z-50 flex-col border-r transition-colors duration-500 ${
        theme === 'dark' ? 'bg-[#050505]/90 border-white/5 backdrop-blur-2xl' : 'bg-white/90 border-gray-100 backdrop-blur-xl'
      }`}>
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-border/60">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/30">
            <Zap className="h-5 w-5 text-white" strokeWidth={2.5} />
          </span>
          <span className="text-base font-bold tracking-tight">BoostPilot</span>
        </div>

        <div className="px-4 pt-5 pb-4">
          <button
            type="button"
            onClick={() => handleTabChange('account')}
            className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left transition-all duration-300 border ${
              theme === 'dark'
                ? 'bg-white/[0.03] border-white/5 hover:bg-white/[0.06]'
                : 'bg-gray-50 border-gray-100 hover:bg-gray-100'
            }`}
          >
            {user?.photo_url ? (
              <Image
                src={user.photo_url}
                alt=""
                width={40}
                height={40}
                className="w-10 h-10 rounded-full border-2 border-primary/20 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full flex items-center justify-center border-2 bg-muted border-border shrink-0">
                <UserIcon className="w-5 h-5 text-primary" />
              </div>
            )}
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-sm font-semibold truncate">{displayName(user)}</span>
              <span className={`text-xs font-medium truncate ${theme === 'dark' ? 'text-white/35' : 'text-gray-400'}`}>
                {user?.email || (user?.username ? `@${user.username}` : 'BoostPilot user')}
              </span>
            </div>
            <div className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setShowBalanceMenu(true)}
            className={`w-full mt-2.5 flex items-center justify-between px-4 h-11 rounded-2xl transition-all duration-300 border ${
              theme === 'dark'
                ? 'bg-white/[0.03] border-white/5 hover:bg-white/[0.06] text-white/60'
                : 'bg-gray-50 border-gray-100 hover:bg-gray-100 text-gray-500'
            }`}
          >
            <span className="flex items-center gap-2">
              <Wallet className="w-3.5 h-3.5 text-primary" />
              <span className="text-xs font-semibold uppercase tracking-wide">Balance</span>
            </span>
            <span className="text-sm font-semibold text-foreground">
              {(() => {
                const bal = Number(user?.balance) || 0;
                const price = getPrice ? getPrice(bal, 'USD', false) : { amount: bal, currency: 'USD' };
                return formatPrice(price.amount, price.currency, true);
              })()}
            </span>
          </button>
        </div>

        <nav className="flex-1 px-4 space-y-1.5">
          <span className={`block px-4 pb-2 text-xs font-semibold uppercase tracking-wider ${
            theme === 'dark' ? 'text-white/25' : 'text-gray-400'
          }`}>
            Navigation
          </span>
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  handleTabChange(tab.id);
                  triggerHaptic('light');
                }}
                className={`w-full flex items-center gap-3 px-4 h-12 rounded-2xl text-left transition-all duration-300 ${
                  isActive
                    ? 'bg-blue-600/10 text-blue-600'
                    : theme === 'dark' ? 'text-white/40 hover:bg-white/5 hover:text-white/70' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
                }`}
              >
                <tab.icon className="w-5 h-5 shrink-0" />
                <span className="text-[13px] font-semibold uppercase tracking-wide">{tab.label}</span>
                {isActive && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.8)]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border/60 space-y-1.5">
          <button
            type="button"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={toggleTheme}
            className={`w-full flex items-center gap-3 px-4 h-11 rounded-2xl transition-all duration-300 ${
              theme === 'dark' ? 'text-white/40 hover:bg-white/5 hover:text-white/70' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
            }`}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-yellow-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            <span className="text-xs font-semibold uppercase tracking-wide">
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className={`w-full flex items-center gap-3 px-4 h-11 rounded-2xl transition-all duration-300 ${
              theme === 'dark' ? 'text-red-400/60 hover:bg-red-500/10 hover:text-red-400' : 'text-red-500/60 hover:bg-red-50 hover:text-red-600'
            }`}
          >
            <LogOut className="w-4 h-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">Sign out</span>
          </button>
          <div className={`px-4 pt-2 text-[10px] font-semibold uppercase tracking-wider ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>
            BoostPilot · Web
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-40 backdrop-blur-xl border-b border-border bg-background/80 transition-all duration-500 ease-in-out md:hidden">
        <div className="max-w-md mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button 
              type="button"
              aria-label="Open profile"
              onClick={() => handleTabChange('account')}
              className="relative group cursor-pointer active:scale-95 transition-all shrink-0"
            >
              {user?.photo_url ? (
                <Image 
                  src={user.photo_url} 
                  alt="Profile" 
                  width={36} 
                  height={36} 
                  className="rounded-full border-2 border-primary/20 group-hover:border-primary/50 transition-all"
                />
              ) : (
                <div className="w-9 h-9 rounded-full flex items-center justify-center border-2 bg-muted border-border">
                  <UserIcon className="w-4.5 h-4.5 text-primary" />
                </div>
              )}
              <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-background"></div>
            </button>
            <div className="flex flex-col -space-y-0.5 min-w-0">
              <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/60">Welcome</span>
              <span className="text-xs font-black truncate max-w-[80px] sm:max-w-[120px]">
                {displayName(user)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 min-w-0 justify-end flex-1">
            <button 
              type="button"
              aria-label="Open balance menu"
              onClick={() => {
                setShowBalanceMenu(true);
                triggerHaptic('medium');
              }}
              className="flex items-center gap-2 px-3 py-2 min-h-[44px] max-w-[140px] sm:max-w-[180px] rounded-2xl cursor-pointer active:scale-95 transition-all border bg-card/50 border-border hover:bg-accent shadow-sm group/balance overflow-hidden"
            >
              <Wallet className="w-3.5 h-3.5 text-primary shrink-0 group-hover/balance:scale-110 transition-transform" />
              <span className="text-[10px] font-black text-foreground leading-none">
                {(() => {
                  const bal = Number(user?.balance) || 0;
                  const price = getPrice ? getPrice(bal, 'USD', false) : { amount: bal, currency: 'USD' };
                  return formatPrice(price.amount, price.currency, true);
                })()}
              </span>
            </button>
            
            <button 
              type="button"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleTheme}
              className="relative w-9 h-9 rounded-2xl flex items-center justify-center transition-all border bg-card/50 border-border active:scale-90 hover:bg-accent shadow-sm shrink-0 before:absolute before:-inset-1.5 before:content-['']"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-yellow-400 animate-in spin-in-90 duration-500" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-600 animate-in spin-in-90 duration-500" />
              )}
            </button>
            
            <button 
              type="button"
              aria-label={unreadNotificationsCount > 0 ? `Open notifications, ${unreadNotificationsCount} unread` : 'Open notifications'}
              onClick={() => {
                setShowNotificationsPanel(true);
                triggerHaptic('medium');
              }}
              className="relative w-9 h-9 rounded-2xl flex items-center justify-center transition-all border bg-card/50 border-border active:scale-90 hover:bg-accent shadow-sm shrink-0 before:absolute before:-inset-1.5 before:content-['']"
            >
              <Bell className="w-4 h-4 text-primary" />
              {unreadNotificationsCount > 0 && (
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center">
                  <span className="text-[8px] font-black text-white leading-none">
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </span>
                </div>
              )}
            </button>
          </div>
        </div>
      </header>

      <header className="hidden md:flex sticky top-0 z-40 items-center justify-between gap-4 px-8 h-16 border-b border-border bg-background/80 backdrop-blur-xl transition-all duration-500 ease-in-out">
        <div className="flex flex-col min-w-0">
          <span className={`text-xs font-semibold uppercase tracking-wider ${theme === 'dark' ? 'text-white/30' : 'text-gray-400'}`}>
            BoostPilot
          </span>
          <h1 className="text-lg font-bold truncate">
            {NAV_TABS.find((t) => t.id === activeTab)?.label || 'Home'}
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label={unreadNotificationsCount > 0 ? `Open notifications, ${unreadNotificationsCount} unread` : 'Open notifications'}
            onClick={() => {
              setShowNotificationsPanel(true);
              triggerHaptic('medium');
            }}
            className="relative w-9 h-9 rounded-2xl flex items-center justify-center transition-all border bg-card/50 border-border active:scale-90 hover:bg-accent shadow-sm"
          >
            <Bell className="w-4 h-4 text-primary" />
            {unreadNotificationsCount > 0 && (
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center">
                <span className="text-[8px] font-black text-white leading-none">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              </div>
            )}
          </button>
        </div>
      </header>

      <main className="max-w-md md:max-w-5xl mx-auto px-4 md:px-8 pt-6 md:pt-8 pb-10">
        {renderTab()}
      </main>

      <nav className={`fixed bottom-0 left-0 right-0 md:hidden z-50 transition-all duration-500 border-t ${
        theme === 'dark' 
          ? 'bg-[#050505]/80 border-white/5 backdrop-blur-2xl' 
          : 'bg-white/90 border-gray-100 backdrop-blur-xl'
      }`}>
        <div className="max-w-md mx-auto px-6 h-20 flex items-center justify-between">
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  handleTabChange(tab.id);
                  triggerHaptic('light');
                }}
                className={`relative flex flex-col items-center gap-1 transition-all duration-300 group flex-1`}
              >
                <div className={`flex items-center justify-center w-10 h-10 rounded-2xl transition-all duration-300 ${
                  isActive 
                    ? 'bg-blue-600/10 text-blue-600' 
                    : theme === 'dark' ? 'text-white/20 group-hover:text-white/40' : 'text-gray-400 group-hover:text-gray-600'
                }`}>
                  <tab.icon className={`w-5 h-5 transition-all duration-300 ${isActive ? 'scale-110' : 'scale-100'}`} />
                </div>
                <span className={`text-[8px] font-black uppercase tracking-[0.15em] transition-all duration-300 ${
                  isActive 
                    ? 'text-blue-600 opacity-100' 
                    : theme === 'dark' ? 'text-white/20 opacity-60' : 'text-gray-400 opacity-60'
                }`}>
                  {tab.label}
                </span>
                {isActive && (
                  <div className="absolute -top-4 w-1 h-1 bg-blue-600 rounded-full shadow-[0_0_8px_rgba(37,99,235,0.8)]" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Balance Menu Modal */}
      {showBalanceMenu && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center p-4">
          <div 
            className="absolute inset-0 bg-background/80 backdrop-blur-sm animate-in fade-in duration-300"
            onClick={() => setShowBalanceMenu(false)}
          />
          <div ref={balanceMenuRef} className={`relative w-full max-w-sm overflow-y-auto max-h-[85vh] rounded-t-[2.5rem] sm:rounded-[2.5rem] border shadow-2xl animate-in slide-in-from-bottom-full sm:zoom-in-95 duration-500 ${
            theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-100'
          }`}>
            <button 
              onClick={() => setShowBalanceMenu(false)}
              aria-label="Close balance menu"
              className={`absolute top-6 right-6 p-2 rounded-full transition-colors before:absolute before:-inset-1.5 before:content-[''] ${
                theme === 'dark' ? 'hover:bg-white/5 text-white/40' : 'hover:bg-gray-100 text-gray-400'
              } z-20`}
            >
              <X className="w-4 h-4" />
            </button>
            <div className="sticky top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-500 via-purple-500 to-indigo-500 z-10" />
            
            {/* Drag Handle for mobile */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 w-12 h-1.5 rounded-full bg-muted-foreground/20 sm:hidden z-10" />
            
            <div className="p-8 pt-12 pb-10">
              <div className="flex flex-col items-center text-center mb-8">
                <div className="w-16 h-16 rounded-[2rem] bg-primary/10 flex items-center justify-center mb-4 group shrink-0">
                  <Wallet className="w-8 h-8 text-primary group-hover:scale-110 transition-transform" />
                </div>
                <h3 className={`text-xl font-black uppercase tracking-tight mb-1 break-words w-full ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>
                  Balance Settings
                </h3>
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">
                  Manage your funds and display
                </p>
              </div>

              <div className="space-y-6">
                {/* Current Balance Display */}
                <div className={`p-6 rounded-[2rem] border text-center overflow-hidden ${
                  theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-100'
                }`}>
                  <span className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/40 block mb-2">Current Balance</span>
                  <div className={`text-2xl sm:text-3xl font-black break-all ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                    {(() => {
                      const bal = Number(user?.balance) || 0;
                      const price = getPrice ? getPrice(bal, 'USD', false) : { amount: bal, currency: 'USD' };
                      return formatPrice(price.amount, price.currency, true);
                    })()}
                  </div>
                </div>

                {/* Actions */}
                <div className="grid grid-cols-1 gap-3">
                  <button
                    onClick={() => {
                      setShowBalanceMenu(false);
                      handleAddFunds();
                    }}
                    className="w-full py-4 bg-primary text-primary-foreground font-black uppercase tracking-[0.2em] rounded-2xl text-[11px] shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Add Funds
                  </button>
                </div>

                {/* Currency Selection */}
                <div className="space-y-4 pt-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">Change Currency</span>
                    {isUpdatingCurrency && (
                      <div className="h-3 w-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {allowedCurrencies.map(curr => (
                      <button
                        key={curr}
                        onClick={() => {
                          handleCurrencyChange(curr);
                          triggerHaptic('selection');
                        }}
                        disabled={isUpdatingCurrency}
                        className={`py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border ${
                          user?.currency === curr 
                            ? 'bg-primary border-primary text-primary-foreground shadow-lg shadow-primary/20 scale-95' 
                            : 'bg-muted/50 border-border text-muted-foreground/60 hover:bg-muted'
                        } ${isUpdatingCurrency ? 'opacity-50' : ''}`}
                      >
                        {curr}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button 
                onClick={() => setShowBalanceMenu(false)}
                className={`w-full mt-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all border ${
                  theme === 'dark' 
                    ? 'bg-white/5 border-white/10 text-white/40 hover:text-white hover:bg-white/10' 
                    : 'bg-gray-100 border-gray-200 text-gray-400 hover:text-gray-600 hover:bg-gray-200'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-background/80 backdrop-blur-sm animate-in fade-in duration-300"
            onClick={() => {
              setShowSuccessModal(false);
              setLastOrder(null);
            }}
          />
          <div ref={successModalRef} className={`relative w-full max-w-sm overflow-hidden rounded-3xl border shadow-2xl animate-in zoom-in-95 slide-in-from-bottom-10 duration-500 ${
            theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-100'
          }`}>
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500" />
            
            <button 
              onClick={() => {
                setShowSuccessModal(false);
                setLastOrder(null);
              }}
              aria-label="Close order confirmation"
              className={`absolute top-4 right-4 p-2 rounded-full transition-colors before:absolute before:-inset-1.5 before:content-[''] ${
                theme === 'dark' ? 'hover:bg-white/5 text-white/40' : 'hover:bg-gray-100 text-gray-400'
              }`}
            >
              <X className="w-4 h-4" />
            </button>

            <div className="p-8 flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-green-500/10 flex items-center justify-center mb-6 animate-bounce">
                <Check className="w-8 h-8 text-green-500" />
              </div>

              <h3 className={`text-xl font-black uppercase tracking-tight mb-2 ${
                theme === 'dark' ? 'text-white' : 'text-gray-900'
              }`}>
                Order Placed!
              </h3>
              <p className={`text-[10px] font-black uppercase tracking-widest mb-8 ${
                theme === 'dark' ? 'text-white/40' : 'text-gray-400'
              }`}>
                Your request is being processed
              </p>

              <div className={`w-full space-y-3 p-5 rounded-2xl mb-8 ${
                theme === 'dark' ? 'bg-white/5' : 'bg-gray-50'
              }`}>
                <div className="flex justify-between items-center">
                  <span className={`text-[10px] font-black uppercase tracking-widest ${
                    theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                  }`}>Order ID</span>
                  <span className={`text-[10px] font-black uppercase ${
                    theme === 'dark' ? 'text-white' : 'text-gray-900'
                  }`}>#{lastOrder?.id?.slice(0, 8)}</span>
                </div>
                <div className="flex justify-between items-center gap-4">
                  <span className={`text-[10px] font-black uppercase tracking-widest shrink-0 ${
                    theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                  }`}>Service</span>
                  <span className={`text-[10px] font-black uppercase text-right ${
                    theme === 'dark' ? 'text-white' : 'text-gray-900'
                  }`}>{lastOrder?.service}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className={`text-[10px] font-black uppercase tracking-widest ${
                    theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                  }`}>Amount</span>
                  <span className={`text-[10px] font-black uppercase ${
                    theme === 'dark' ? 'text-white' : 'text-gray-900'
                  }`}>{lastOrder?.quantity.toLocaleString()} units</span>
                </div>
                <div className="flex justify-between items-center border-t border-dashed pt-3 mt-3 border-white/10">
                  <span className={`text-[10px] font-black uppercase tracking-widest ${
                    theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                  }`}>Total Cost</span>
                  <span className="text-sm font-black text-blue-500">
                    {(() => {
                      const cost = lastOrder?.cost || 0;
                      const price = getPrice ? getPrice(cost, lastOrder?.currency || 'USD') : { amount: cost, currency: lastOrder?.currency || 'USD' };
                      return formatPrice(price.amount, price.currency);
                    })()}
                  </span>
                </div>
                
                {lastOrder?.isDrip && (
                  <div className="mt-3 pt-3 border-t border-dashed border-white/10">
                    <div className="text-[9px] font-black text-amber-500 uppercase tracking-widest mb-2">
                      ⏱️ Drip-Feed Scheduled
                    </div>
                    <div className={`text-[8px] space-y-1 ${theme === 'dark' ? 'text-white/60' : 'text-gray-600'}`}>
                      <div>Total Runs: {lastOrder?.totalRuns}</div>
                      <div>Scheduled at intervals - Check Orders for details</div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-3 w-full">
                <button
                  onClick={() => {
                    setShowSuccessModal(false);
                    setLastOrder(null);
                    handleTabChange('orders');
                  }}
                  className="w-full h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20"
                >
                  <ClipboardList className="w-4 h-4" />
                  View History
                </button>
                <button
                  onClick={() => {
                    setShowSuccessModal(false);
                    setLastOrder(null);
                  }}
                  className={`w-full h-12 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 ${
                    theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-900'
                  }`}
                >
                  Place Another
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Notifications Panel */}
      {showNotificationsPanel && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center p-4">
          <div 
            className="absolute inset-0 bg-background/80 backdrop-blur-sm animate-in fade-in duration-300"
            onClick={() => setShowNotificationsPanel(false)}
          />
          <div ref={notificationsPanelRef} className={`relative w-full max-w-sm overflow-y-auto max-h-[85vh] rounded-t-[2.5rem] sm:rounded-[2.5rem] border shadow-2xl animate-in slide-in-from-bottom-full sm:zoom-in-95 duration-500 ${
            theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-100'
          }`}>
            <button 
              onClick={() => setShowNotificationsPanel(false)}
              aria-label="Close notifications"
              className={`absolute top-6 right-6 p-2 rounded-full transition-colors before:absolute before:-inset-1.5 before:content-[''] ${
                theme === 'dark' ? 'hover:bg-white/5 text-white/40' : 'hover:bg-gray-100 text-gray-400'
              } z-20`}
            >
              <X className="w-4 h-4" />
            </button>
            <div className="sticky top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-500 via-purple-500 to-indigo-500 z-10" />
            
            {/* Drag Handle for mobile */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 w-12 h-1.5 rounded-full bg-muted-foreground/20 sm:hidden z-10" />
            
            <div className="p-8 pt-12 pb-10">
              <div className="flex flex-col items-center text-center mb-8">
                <div className="w-16 h-16 rounded-[2rem] bg-primary/10 flex items-center justify-center mb-4 group shrink-0">
                  <Bell className="w-8 h-8 text-primary group-hover:scale-110 transition-transform" />
                </div>
                <h3 className={`text-xl font-black uppercase tracking-tight mb-1 break-words w-full ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>
                  Notifications
                </h3>
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">
                  Stay updated with your orders
                </p>
              </div>

              <div className="space-y-4 max-h-96 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="text-center py-12">
                    <div className={`w-12 h-12 rounded-full mx-auto mb-4 flex items-center justify-center ${
                      theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'
                    }`}>
                      <Bell className={`w-6 h-6 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`} />
                    </div>
                    <p className={`text-sm font-medium ${theme === 'dark' ? 'text-white/40' : 'text-gray-500'}`}>
                      No notifications yet
                    </p>
                    <p className={`text-[10px] font-black uppercase tracking-widest mt-1 ${
                      theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                    }`}>
                      We&apos;ll notify you when something happens
                    </p>
                  </div>
                ) : (
                  notifications
                    .slice()
                    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                    .map((notification) => (
                      <div
                        key={notification.id}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key !== 'Enter' && e.key !== ' ') return;
                          e.preventDefault();
                          e.currentTarget.click();
                        }}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                          !notification.read
                            ? theme === 'dark'
                              ? 'bg-blue-500/5 border-blue-500/20'
                              : 'bg-blue-50 border-blue-200'
                            : theme === 'dark'
                              ? 'bg-white/5 border-white/10 hover:bg-white/10'
                              : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                        }`}
                        onClick={async () => {
                          if (!notification.read) {
                            // Mark as read
                            try {
                              // The table has no `read` column — acknowledgement
                              // is `status = 'sent'`, and ownership is enforced
                              // server-side by /api/miniapp/notifications. The
                              // auth header is required for pure Telegram
                              // sessions that carry no bp_session cookie.
                              const WebApp = await getWebAppCached();
                              const res = await fetch('/api/miniapp/notifications', {
                                method: 'PATCH',
                                headers: {
                                  'Content-Type': 'application/json',
                                  'x-telegram-init-data': WebApp?.initData || '',
                                },
                                body: JSON.stringify({ id: notification.id }),
                              });
                              if (!res.ok) throw new Error(`HTTP ${res.status}`);

                              setNotifications(prev => 
                                prev.map(n => 
                                  n.id === notification.id 
                                    ? { ...n, read: true, status: 'sent' } 
                                    : n
                                )
                              );
                            } catch (error) {
                              console.error('Failed to mark notification as read:', error);
                            }
                          }
                          
                          // Handle notification action based on type
                          if (notification.type === 'order_status') {
                            handleTabChange('orders');
                            setShowNotificationsPanel(false);
                          }
                        }}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            notification.type === 'deposit_success' 
                              ? 'bg-green-500/10 text-green-500'
                              : notification.type === 'order_status'
                              ? 'bg-blue-500/10 text-blue-500'
                              : 'bg-orange-500/10 text-orange-500'
                          }`}>
                            {notification.type === 'deposit_success' ? (
                              <Check className="w-4 h-4" />
                            ) : notification.type === 'order_status' ? (
                              <ClipboardList className="w-4 h-4" />
                            ) : (
                              <Bell className="w-4 h-4" />
                            )}
                          </div>
                          
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className={`text-sm font-bold leading-tight ${
                                theme === 'dark' ? 'text-white' : 'text-gray-900'
                              }`}>
                                {notification.title}
                              </h4>
                              {!notification.read && (
                                <div className="w-2 h-2 bg-blue-500 rounded-full shrink-0 mt-1" />
                              )}
                            </div>
                            
                            <p className={`text-xs leading-relaxed mt-1 ${
                              theme === 'dark' ? 'text-white/60' : 'text-gray-600'
                            }`}>
                              {notification.message}
                            </p>
                            
                            <p className={`text-[10px] font-black uppercase tracking-widest mt-2 ${
                              theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                            }`}>
                              {new Date(notification.created_at).toLocaleDateString()} • {new Date(notification.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Announcement Popup */}
      <AnnouncementPopup 
        announcements={announcements}
        viewedAnnouncementIds={viewedAnnouncementIds}
        userId={user?.id || ''}
        theme={theme}
        triggerHaptic={triggerHaptic}
        onViewed={(id) => setViewedAnnouncementIds(prev => [...prev, id])}
      />
    </div>
  );
}
