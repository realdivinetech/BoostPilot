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
import { Search, History, ShoppingCart, Wallet, ChevronRight, X, Ticket as TicketIcon, User as UserIcon, Bell, Plus, MessageSquare, ExternalLink, Clock, RefreshCcw } from 'lucide-react';

interface User {
  id: string;
  telegram_id: number;
  username: string;
  first_name: string;
  last_name: string;
  photo_url: string;
  balance: number;
  spent_balance: number;
  currency: string;
}

interface Service {
  id: number;
  name: string;
  category: string;
  rate_per_1000_base: number;
  min_qty: number;
  max_qty: number;
  description: string;
  eta_hint?: string;
  markup_pct: number;
  has_refill: boolean;
  has_cancel: boolean;
  has_drip: boolean;
  type?: string;
  extra_parameters?: Record<string, any>;
  field_labels?: Record<string, string>;
  field_descriptions?: Record<string, string>;
  required_fields?: string[];
  popularity?: number;
  health_status?: 'Good' | 'Fair' | 'Poor' | 'Unknown';
  health_metrics?: {
    avg_completion_time: number;
    success_rate: number;
    sample_size: number;
    last_updated: string;
  };
  categories?: { id: number; name: string; markup_pct: number };
  platforms?: { id: number; name: string; markup_pct: number };
  providers?: { id: number; name: string; markup_pct: number };
}

interface Order {
  id: string;
  service_id: number;
  link: string;
  quantity: number;
  status: string;
  provider_order_id?: string;
  refill_status?: string;
  refill_history?: any[];
  cost: number;
  charge: number;
  currency: string;
  created_at: string;
  details?: Record<string, any>;
  start_count?: number;
  remaining?: number;
  services: { 
    name: string;
    has_refill: boolean;
    has_cancel: boolean;
    providers: { name: string };
  };
}

interface Announcement {
  id: string;
  title: string;
  content: string;
  type: 'info' | 'warning' | 'success' | 'promotion';
  created_at: string;
}

interface Ticket {
  id: string;
  subject: string;
  status: string;
  category: string;
  created_at: string;
  ticket_messages: {
    id: string;
    sender: 'user' | 'admin';
    message: string;
    created_at: string;
  }[];
}

interface Promo {
  code: string;
  discount_type: 'percent' | 'fixed';
  value: number;
  ends_at: string;
  active: boolean;
}

const SERVICE_TYPE_FIELDS: Record<string, { label: string; key: string; type: string; placeholder?: string; options?: any }[]> = {
  'Default': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' }
  ],
  'Custom Comments': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Comments (one per line)', key: 'comments', type: 'textarea', placeholder: 'Enter comments...' }
  ],
  'Mentions Hashtag': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Hashtag', key: 'hashtag', type: 'text', placeholder: 'Enter hashtag' }
  ],
  'Mentions User Followers': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Username', key: 'username', type: 'text', placeholder: 'Enter username' }
  ],
  'Mentions Media Likers': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Media Link', key: 'media', type: 'url', placeholder: 'Enter media link' }
  ],
  'SEO': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Keywords (one per line)', key: 'keywords', type: 'textarea', placeholder: 'Enter keywords...' }
  ],
  'Subscriptions': [
    { label: 'Username', key: 'username', type: 'text', placeholder: 'Enter username' },
    { label: 'Min Quantity', key: 'min', type: 'number', placeholder: 'Min' },
    { label: 'Max Quantity', key: 'max', type: 'number', placeholder: 'Max' },
    { label: 'Delay (minutes)', key: 'delay', type: 'number', placeholder: 'Delay' },
    { label: 'Expiry Date', key: 'expiry', type: 'date', placeholder: 'Expiry' },
    { label: 'Posts Count', key: 'posts', type: 'number', placeholder: 'Posts' },
    { label: 'Old Posts', key: 'old_posts', type: 'number', placeholder: 'Old posts' }
  ],
  'Polls': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Answer Number', key: 'answer_number', type: 'number', placeholder: 'Answer number' }
  ],
  'Web Traffic': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Device', key: 'device', type: 'select', options: ['Desktop', 'Mobile', 'Tablet'] },
    { label: 'Country', key: 'country', type: 'text', placeholder: 'e.g. USA' },
    { label: 'Type of Traffic', key: 'type_of_traffic', type: 'text', placeholder: 'e.g. Social' },
    { label: 'Referring URL', key: 'referring_url', type: 'url', placeholder: 'https://...' },
    { label: 'Google Keyword', key: 'google_keyword', type: 'text', placeholder: 'Enter keyword' }
  ]
};

export default function MiniAppContent() {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    document.documentElement.classList.toggle('dark', newTheme === 'dark');
    import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.impactOccurred('light'));
  };

  const handleAddFunds = async () => {
    try {
      const WebApp = (await import('@twa-dev/sdk')).default;
      WebApp.HapticFeedback.impactOccurred('medium');
      
      // Trigger deposit prompt via API
      await fetch('/api/miniapp/user/deposit', {
        method: 'POST',
        headers: {
          'x-telegram-init-data': WebApp.initData
        }
      });

      WebApp.close();
      // The bot will handle showing the add funds menu when the user returns
    } catch (error) {
      console.error('Error closing WebApp:', error);
    }
  };

  const router = useRouter();
  
  const getEffectiveMarkup = (service: Service) => {
    if (!service) return 0;
    if (service.markup_pct > 0) return service.markup_pct;
    if (service.categories?.markup_pct && service.categories.markup_pct > 0) return service.categories.markup_pct;
    if (service.platforms?.markup_pct && service.platforms.markup_pct > 0) return service.platforms.markup_pct;
    if (service.providers?.markup_pct && service.providers.markup_pct > 0) return service.providers.markup_pct;
    return 0;
  };

  const [user, setUser] = useState<User | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [fxRates, setFxRates] = useState<any[]>([]);
  const [isUpdatingCurrency, setIsUpdatingCurrency] = useState(false);

  const getPrice = useCallback((usdAmount: number) => {
    if (!user || user.currency === 'USD') return { amount: usdAmount, currency: 'USD' };
    const rate = fxRates.find(r => r.target_currency === user.currency);
    if (!rate) return { amount: usdAmount, currency: 'USD' };
    const converted = usdAmount * rate.rate * (1 + (rate.spread_pct / 100));
    return { amount: converted, currency: user.currency };
  }, [user, fxRates]);

  const allowedCurrencies = [
    'USD', 'EUR', 'GBP', 'INR', 'PKR', 'BDT', 'RUB', 'TRY', 'NGN', 'EGP', 'MYR', 'IDR', 'GHS', 'KES', 'ZAR'
  ];

  const handleCurrencyChange = async (currency: string) => {
    if (!user || isUpdatingCurrency) return;
    setIsUpdatingCurrency(true);
    try {
      const WebApp = (await import('@twa-dev/sdk')).default;
      const res = await fetch('/api/miniapp/user/currency', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp.initData
        },
        body: JSON.stringify({ currency })
      });

      if (res.ok) {
        WebApp.HapticFeedback.notificationOccurred('success');
        setUser(prev => prev ? { ...prev, currency } : null);
      } else {
        const err = await res.json();
        WebApp.HapticFeedback.notificationOccurred('error');
        alert(err.error || 'Failed to update currency');
      }
    } catch (error) {
      console.error('Currency update error:', error);
    } finally {
      setIsUpdatingCurrency(false);
    }
  };
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'home' | 'services' | 'history' | 'tickets' | 'account' | 'refills'>('home');
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'processing' | 'complete' | 'failed' | 'cancelled' | 'in_progress' | 'refilling'>('all');

  const refills = useMemo(() => {
    return orders.filter(o => o.refill_status && o.refill_status !== 'none');
  }, [orders]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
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
  const [ticketFormData, setTicketFormData] = useState({ subject: '', message: '', category: 'general' });
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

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
      const promo = promos.find(p => p.code === orderFormData.promo_code && p.active);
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
  }, [selectedService, orderFormData.quantity, orderFormData.runs, orderFormData.promo_code, promos, getPrice]);

  const canPlaceOrder = useMemo(() => {
    if (!selectedService || !user) return false;
    const balanceInCurrency = getPrice(user.balance || 0).amount;
    const hasEnoughBalance = balanceInCurrency >= calculatedCost;
    const withinLimits = (orderFormData.quantity || 0) >= selectedService.min_qty && (orderFormData.quantity || 0) <= selectedService.max_qty;
    return !isOrdering && hasEnoughBalance && withinLimits;
  }, [isOrdering, user, calculatedCost, orderFormData.quantity, selectedService, getPrice]);

  useEffect(() => {
    // Dynamically import WebApp only on client side
    const initWebApp = async () => {
      try {
        const WebApp = (await import('@twa-dev/sdk')).default;
        WebApp.ready();
        WebApp.expand();
        
        // Check for user ID in initDataUnsafe
        const tgUser = WebApp.initDataUnsafe?.user;
        
        if (!tgUser || !tgUser.id) {
          // If no user ID, redirect to access-denied
          router.push('/access-denied');
          return;
        }

        const fetchData = async () => {
          const initData = WebApp.initData;
          try {
            const headers = { 'x-telegram-init-data': initData };
            
            const [userRes, servicesRes, ordersRes, announcementsRes, ticketsRes, promosRes, fxRes] = await Promise.all([
              fetch('/api/miniapp/user', { headers }),
              fetch('/api/miniapp/services', { headers }),
              fetch('/api/miniapp/orders', { headers }),
              fetch('/api/miniapp/announcements', { headers }),
              fetch('/api/miniapp/tickets', { headers }),
              fetch('/api/miniapp/promos', { headers }),
              fetch('/api/miniapp/fx', { headers })
            ]);

            if (userRes.ok) setUser(await userRes.json());
            if (servicesRes.ok) setServices(await servicesRes.json());
            if (ordersRes.ok) setOrders(await ordersRes.json());
            if (announcementsRes.ok) setAnnouncements(await announcementsRes.json());
            if (ticketsRes.ok) setTickets(await ticketsRes.json());
            if (promosRes.ok) setPromos(await promosRes.json());
            if (fxRes.ok) setFxRates(await fxRes.json());
          } catch (error) {
            console.error('Failed to fetch data:', error);
          } finally {
            setLoading(false);
          }
        };

        fetchData();
      } catch (err) {
        console.error('Error initializing WebApp:', err);
        router.push('/access-denied');
      }
    };

    initWebApp();
  }, [router]);

  const categories = useMemo(() => {
    const cats = new Set(services.map(s => s.categories?.name || s.category || 'General'));
    return Array.from(cats).filter(Boolean).sort();
  }, [services]);

  const platforms = useMemo(() => {
    const plats = new Set(services.map(s => s.platforms?.name).filter(Boolean));
    return Array.from(plats).sort();
  }, [services]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders;
    return orders.filter(o => o.status === orderFilter);
  }, [orders, orderFilter]);

  const filteredServices = useMemo(() => {
    return services.filter(s => {
      const categoryName = s.categories?.name || s.category || 'General';
      const platformName = s.platforms?.name || '';
      const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (s.description && s.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
                          categoryName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          platformName.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = !selectedCategory || categoryName === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [services, searchQuery, selectedCategory]);

  const [sortBy, setSortBy] = useState<'id' | 'price_asc' | 'price_desc' | 'speed' | 'popularity'>('id');

  const sortedServices = useMemo(() => {
    let sorted = [...filteredServices];
    switch (sortBy) {
      case 'price_asc':
        sorted.sort((a, b) => {
          const priceA = a.rate_per_1000_base * (1 + (getEffectiveMarkup(a) / 100));
          const priceB = b.rate_per_1000_base * (1 + (getEffectiveMarkup(b) / 100));
          return priceA - priceB;
        });
        break;
      case 'price_desc':
        sorted.sort((a, b) => {
          const priceA = a.rate_per_1000_base * (1 + (getEffectiveMarkup(a) / 100));
          const priceB = b.rate_per_1000_base * (1 + (getEffectiveMarkup(b) / 100));
          return priceB - priceA;
        });
        break;
      case 'popularity':
        sorted.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
        break;
      case 'speed':
        // Sort by delivery speed if available, or name as fallback
        sorted.sort((a, b) => (a.eta_hint || '').localeCompare(b.eta_hint || ''));
        break;
      default:
        sorted.sort((a, b) => a.id - b.id);
    }
    return sorted;
  }, [filteredServices, sortBy]);

  const handleOrderAction = async (orderId: string, action: 'cancel' | 'refill') => {
    try {
      const sdk = await import('@twa-dev/sdk');
      const WebApp = sdk.default;
      sdk.default.HapticFeedback.impactOccurred('medium');
      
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
        o.id === orderId ? { ...o, refill_status: action === 'refill' ? 'pending' : o.refill_status } : o
      ));
      
      sdk.default.showAlert(result.message || `Order ${action} request submitted!`);
    } catch (err: any) {
      const sdk = await import('@twa-dev/sdk');
      sdk.default.showAlert(err.message);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !user) return;
    
    setIsOrdering(true);
    try {
      const WebApp = (await import('@twa-dev/sdk')).default;
      const res = await fetch('/api/miniapp/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp.initData
        },
        body: JSON.stringify({
          serviceId: selectedService.id,
          link: orderFormData.link,
          quantity: orderFormData.quantity,
          promo_code: orderFormData.promo_code,
          runs: orderFormData.runs > 0 ? orderFormData.runs : undefined,
          interval: orderFormData.interval > 0 ? orderFormData.interval : undefined,
          details: orderFormData.details
        })
      });

      if (res.ok) {
        WebApp.HapticFeedback.notificationOccurred('success');
        setSelectedService(null);
        setOrderFormData({ link: '', quantity: 0, promo_code: '', runs: 0, interval: 0, details: {} });
        // Refresh data
        const headers = { 'x-telegram-init-data': WebApp.initData };
        const [userRes, ordersRes] = await Promise.all([
          fetch('/api/miniapp/user', { headers }),
          fetch('/api/miniapp/orders', { headers })
        ]);
        if (userRes.ok) setUser(await userRes.json());
        if (ordersRes.ok) setOrders(await ordersRes.json());
      } else {
        const err = await res.json();
        WebApp.HapticFeedback.notificationOccurred('error');
        alert(err.error || 'Failed to place order');
      }
    } catch (error) {
      console.error('Order error:', error);
    } finally {
      setIsOrdering(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    setIsCreatingTicket(true);
    try {
      const WebApp = (await import('@twa-dev/sdk')).default;
      const res = await fetch('/api/miniapp/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': WebApp.initData
        },
        body: JSON.stringify(ticketFormData)
      });

      if (res.ok) {
        WebApp.HapticFeedback.notificationOccurred('success');
        setShowTicketModal(false);
        setTicketFormData({ subject: '', message: '', category: 'general' });
        // Refresh tickets
        const headers = { 'x-telegram-init-data': WebApp.initData };
        const ticketsRes = await fetch('/api/miniapp/tickets', { headers });
        if (ticketsRes.ok) setTickets(await ticketsRes.json());
      } else {
        const err = await res.json();
        WebApp.HapticFeedback.notificationOccurred('error');
        alert(err.error || 'Failed to create ticket');
      }
    } catch (error) {
      console.error('Ticket error:', error);
    } finally {
      setIsCreatingTicket(false);
    }
  };

  if (loading) {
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
                <div className="h-full bg-gradient-to-r from-blue-600 to-purple-600 w-1/3 rounded-full animate-[loading_2s_infinite]"></div>
              </div>
              <span className={`${theme === 'dark' ? 'text-white/20' : 'text-gray-400'} text-[8px] font-black uppercase tracking-[0.4em] ml-1`}>Initializing System...</span>
            </div>
          </div>
        </div>

        <style jsx>{`
          @keyframes loading {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(300%); }
          }
        `}</style>
      </div>
    );
  }

  // If we reach here, user is authenticated
  return (
    <div className={`min-h-screen ${theme === 'dark' ? 'bg-[#050505]' : 'bg-gray-50'} ${theme === 'dark' ? 'text-white' : 'text-gray-900'} pb-24 overflow-x-hidden selection:bg-blue-500/20 transition-colors duration-300`}>
      {/* Background Glows */}
      <div className={`fixed top-0 left-0 right-0 h-[500px] bg-gradient-to-b ${theme === 'dark' ? 'from-blue-600/20' : 'from-blue-600/10'} to-transparent pointer-events-none z-0`}></div>
      <div className={`fixed -top-24 -left-24 w-96 h-96 ${theme === 'dark' ? 'bg-purple-600/10' : 'bg-purple-600/5'} rounded-full blur-[120px] pointer-events-none z-0`}></div>
      
      {/* Header */}
      <header className={`sticky top-0 z-40 ${theme === 'dark' ? 'bg-[#050505]/60' : 'bg-white/60'} backdrop-blur-xl border-b ${theme === 'dark' ? 'border-white/5' : 'border-gray-200'} px-4 sm:px-6 py-4 sm:py-5`}>
        <div className="flex items-center justify-between max-w-2xl mx-auto">
          <div className="flex items-center gap-3">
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
              <h1 className={`text-base font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-gray-900'} leading-none mb-1`}>
                {user?.first_name || user?.username || 'BOOSTPILOT'}
              </h1>
              <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">
                ID: {user?.telegram_id}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={toggleTheme}
              className={`p-2 rounded-xl ${theme === 'dark' ? 'bg-white/5 border-white/10 text-blue-400' : 'bg-gray-100 border-gray-200 text-blue-600'} border transition-all`}
            >
              {theme === 'dark' ? '🌙' : '☀️'}
            </button>
            <div className="flex flex-col items-end">
              <span className={`text-[9px] font-black ${theme === 'dark' ? 'text-white/30' : 'text-gray-400'} uppercase tracking-widest mb-1`}>Available Funds</span>
              <div className={`flex items-center gap-2 ${theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-100 border-gray-200'} border px-3 py-1.5 rounded-xl`}>
                <Wallet className="w-3.5 h-3.5 text-blue-400" />
                <span className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{(() => {
                  const price = getPrice(user?.balance || 0);
                  return `${price.currency} ${price.amount.toFixed(2)}`;
                })()}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 pt-6 pb-20">
        {activeTab === 'home' && (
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
                    onClick={() => setActiveTab('services')}
                    className="px-6 py-3.5 bg-white text-blue-600 rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-blue-50 transition-all active:scale-95 shadow-xl"
                  >
                    Start Boosting
                  </button>
                  <button 
                    onClick={handleAddFunds}
                    className="px-6 py-3.5 bg-blue-500/20 text-white border border-white/20 rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-blue-500/30 transition-all active:scale-95"
                  >
                    Add Funds
                  </button>
                </div>
              </div>
              {/* Decorative Elements */}
              <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
              <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/2 w-48 h-48 bg-indigo-400/20 rounded-full blur-3xl"></div>
              <ShoppingCart className="absolute -right-4 -bottom-4 w-32 h-32 text-white/5 -rotate-12" />
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className={`${theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/[0.08]' : 'bg-white border-gray-200 hover:bg-gray-50 shadow-sm'} p-5 rounded-[24px] backdrop-blur-md group transition-colors border`}>
                <div className="flex justify-between items-start mb-2">
                  <div className="p-2 bg-blue-500/10 rounded-lg">
                    <History className="w-4 h-4 text-blue-400" />
                  </div>
                  <Badge variant="outline" className="border-blue-500/20 text-blue-400 text-[8px] font-black">LIFETIME</Badge>
                </div>
                <span className={`text-[9px] font-black ${theme === 'dark' ? 'text-white/30' : 'text-gray-400'} uppercase tracking-widest block mb-1`}>Total Orders</span>
                <span className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{orders.length}</span>
              </div>
              <div className={`${theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/[0.08]' : 'bg-white border-gray-200 hover:bg-gray-50 shadow-sm'} p-5 rounded-[24px] backdrop-blur-md group transition-colors border`}>
                <div className="flex justify-between items-start mb-2">
                  <div className="p-2 bg-purple-500/10 rounded-lg">
                    <Wallet className="w-4 h-4 text-purple-400" />
                  </div>
                  <Badge variant="outline" className="border-purple-500/20 text-purple-400 text-[8px] font-black">INVESTED</Badge>
                </div>
                <span className={`text-[9px] font-black ${theme === 'dark' ? 'text-white/30' : 'text-gray-400'} uppercase tracking-widest block mb-1`}>Total Spent</span>
                <span className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{(() => {
                  const price = getPrice(user?.spent_balance || 0);
                  return `${price.currency} ${price.amount.toFixed(2)}`;
                })()}</span>
              </div>
            </div>

            {/* Quick Reorder */}
            {orders.length > 0 && (
              <div className="space-y-4">
                <div className="flex justify-between items-center px-1">
                  <h2 className={`text-[10px] font-black ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'} uppercase tracking-[0.3em] flex items-center gap-2`}>
                    <History className="w-3.5 h-3.5" /> Quick Reorder
                  </h2>
                  <button onClick={() => setActiveTab('history')} className="text-[10px] font-black text-blue-400 uppercase tracking-widest hover:underline">View All</button>
                </div>
                <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
                  {orders.slice(0, 3).map(order => (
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
                      className={`${theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/[0.08]' : 'bg-white border-gray-200 hover:bg-gray-50 shadow-sm'} p-5 rounded-[24px] transition-all border cursor-pointer group active:scale-[0.98] w-[280px] flex-shrink-0`}
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="bg-blue-600/10 text-blue-400 p-2 rounded-xl group-hover:bg-blue-600 group-hover:text-white transition-colors">
                          <Plus className="w-4 h-4" />
                        </div>
                        <Badge className={`uppercase text-[8px] font-black tracking-widest px-2 py-1 rounded-lg ${
                          order.status === 'complete' ? 'bg-green-500/10 text-green-500' : 
                          'bg-blue-500/10 text-blue-500'
                        }`}>
                          {order.status}
                        </Badge>
                      </div>
                      <h4 className={`text-sm font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} line-clamp-1 uppercase mb-1`}>{order.services.name}</h4>
                      <p className={`text-[10px] ${theme === 'dark' ? 'text-white/30' : 'text-gray-400'} font-bold truncate mb-4`}>{order.link}</p>
                      <div className={`flex items-center justify-between pt-4 border-t ${theme === 'dark' ? 'border-white/5' : 'border-gray-100'}`}>
                        <span className={`text-[10px] font-black ${theme === 'dark' ? 'text-white/60' : 'text-gray-500'}`}>{order.quantity.toLocaleString()} units</span>
                        <span className="text-xs font-black text-blue-400">{(() => {
                          const price = getPrice(order.charge);
                          return `${price.currency} ${price.amount.toFixed(2)}`;
                        })()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

              {/* Promo Codes Section */}
              {promos.length > 0 && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center px-1">
                    <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] flex items-center gap-2">
                      <ShoppingCart className="w-3 h-3" /> Active Offers
                    </h2>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4">
                    {promos.map(promo => (
                      <div key={promo.code} className="flex-shrink-0 w-64 bg-gradient-to-br from-blue-600/20 to-purple-600/20 border border-blue-500/30 rounded-[24px] p-5 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                          <ShoppingCart className="w-12 h-12" />
                        </div>
                        <div className="relative z-10 space-y-3">
                          <div className="flex items-center justify-between">
                            <Badge className="bg-blue-600 text-white font-black uppercase text-[8px] tracking-widest px-2 py-1 rounded-lg">
                              {promo.discount_type === 'percent' ? `${promo.value}% OFF` : `${(() => {
                                const price = getPrice(promo.value);
                                return `${price.currency}${price.amount.toFixed(2)}`;
                              })()} OFF`}
                            </Badge>
                            <span className="text-[8px] font-black text-white/40 uppercase tracking-widest">Ends {new Date(promo.ends_at).toLocaleDateString()}</span>
                          </div>
                          <div className="space-y-1">
                            <h3 className="text-sm font-black text-white uppercase tracking-tight">Code: {promo.code}</h3>
                            <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest">Apply at checkout</p>
                          </div>
                          <button 
                            onClick={() => {
                              setOrderFormData(prev => ({ ...prev, promo_code: promo.code }));
                              setActiveTab('services');
                            }}
                            className="w-full py-2.5 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl text-[10px] font-black text-white uppercase tracking-widest transition-all active:scale-95"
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
              {announcements.length > 0 && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center px-1">
                    <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] flex items-center gap-2">
                      <Bell className="w-3 h-3" /> Latest Updates
                    </h2>
                  </div>
                  <div className="grid gap-3">
                    {announcements.slice(0, 3).map(ann => (
                      <div key={ann.id} className={`p-4 rounded-2xl border ${
                        ann.type === 'promotion' ? 'bg-blue-600/10 border-blue-500/20' : 
                        ann.type === 'warning' ? 'bg-amber-500/10 border-amber-500/20' :
                        'bg-white/5 border-white/10'
                      }`}>
                        <div className="flex items-center gap-2 mb-1">
                          <div className={`w-1.5 h-1.5 rounded-full ${
                            ann.type === 'promotion' ? 'bg-blue-500' : 
                            ann.type === 'warning' ? 'bg-amber-500' :
                            'bg-white/40'
                          }`} />
                          <h3 className="text-xs font-black text-white uppercase tracking-tight">{ann.title}</h3>
                        </div>
                        <p className="text-[10px] text-white/40 leading-relaxed line-clamp-2">{ann.content}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent Orders Shortcut */}
              {orders.length > 0 && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center px-1">
                    <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">Recent Orders</h2>
                    <button onClick={() => setActiveTab('history')} className="text-[10px] font-black text-blue-400 uppercase tracking-widest">View All</button>
                  </div>
                  <div className="space-y-3">
                    {orders.slice(0, 2).map(order => (
                      <div key={order.id} className="bg-white/5 border border-white/10 p-4 rounded-2xl flex items-center justify-between">
                        <div className="space-y-1">
                          <h4 className="text-[11px] font-black text-white line-clamp-1 uppercase">{order.services.name}</h4>
                          <span className="text-[9px] font-bold text-white/20 uppercase">{new Date(order.created_at).toLocaleDateString()}</span>
                        </div>
                        <Badge className={`uppercase text-[8px] font-black tracking-widest px-2 py-0.5 rounded-lg ${
                          order.status === 'complete' ? 'bg-green-500/10 text-green-500' : 
                          'bg-blue-500/10 text-blue-500'
                        }`}>
                          {order.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'services' && (
            <div className="space-y-6 sm:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Announcements */}
              {announcements.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] flex items-center gap-2">
                      <Bell className="w-3.5 h-3.5 text-blue-400" /> System Broadcasts
                    </h2>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4">
                    {announcements.map(ann => (
                      <div key={ann.id} className={`flex-shrink-0 w-72 p-4 rounded-2xl border backdrop-blur-md relative overflow-hidden group ${
                        ann.type === 'promotion' ? 'bg-blue-600/10 border-blue-500/20' : 
                        ann.type === 'warning' ? 'bg-amber-500/10 border-amber-500/20' :
                        'bg-white/5 border-white/10'
                      }`}>
                        <div className="relative z-10">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge variant="outline" className={`text-[8px] font-black uppercase tracking-widest ${
                              ann.type === 'promotion' ? 'text-blue-400 border-blue-500/20' : 
                              ann.type === 'warning' ? 'text-amber-400 border-amber-500/20' :
                              'text-white/40 border-white/10'
                            }`}>
                              {ann.type}
                            </Badge>
                            <span className="text-[9px] font-bold text-white/20 uppercase">{new Date(ann.created_at).toLocaleDateString()}</span>
                          </div>
                          <h3 className="text-xs font-black text-white uppercase tracking-tight mb-1">{ann.title}</h3>
                          <p className="text-[10px] text-white/40 leading-relaxed line-clamp-2">{ann.content}</p>
                        </div>
                        <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
                          <Bell className="w-16 h-16" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Search and Filter */}
              <div className="space-y-4">
                <div className="relative group">
                  <Search className="absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20 group-focus-within:text-blue-500 transition-colors" />
                  <input 
                    type="text"
                    placeholder="Search premium services..."
                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 sm:py-5 pl-12 sm:pl-14 pr-4 sm:pr-6 text-sm font-medium focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:text-white/10"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {/* Popular Quick-Select */}
                <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4">
                  {platforms.length > 0 ? (
                    platforms.map(platform => (
                      <button
                        key={platform}
                        onClick={() => {
                          setSearchQuery(platform!);
                          import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.impactOccurred('light'));
                        }}
                        className={`flex-shrink-0 px-4 py-2 border rounded-full text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 ${
                          searchQuery === platform 
                            ? 'bg-blue-600 border-blue-400 text-white' 
                            : theme === 'dark' 
                              ? 'bg-white/5 border-white/10 text-white/40 hover:bg-white/10 hover:text-white' 
                              : 'bg-white border-gray-200 text-gray-400 hover:bg-gray-50 hover:text-gray-600 shadow-sm'
                        }`}
                      >
                        {platform}
                      </button>
                    ))
                  ) : (
                    <span className={`text-[10px] font-black uppercase tracking-widest px-4 py-2 ${theme === 'dark' ? 'text-white/10' : 'text-gray-300'}`}>
                      No Platforms Available
                    </span>
                  )}
                </div>
              </div>

              {/* Categories Navigation */}
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">Categories</h2>
                  <div className="flex items-center gap-4">
                    <span className="text-[10px] font-black text-blue-400/40 uppercase tracking-widest">{filteredServices.length} Services</span>
                    <select 
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as any)}
                      className={`bg-transparent text-[10px] font-black uppercase tracking-widest border-none focus:ring-0 ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}
                    >
                      <option value="id">Default</option>
                      <option value="price_asc">Price Low-High</option>
                      <option value="price_desc">Price High-Low</option>
                      <option value="popularity">Popularity</option>
                      <option value="speed">Speed</option>
                    </select>
                  </div>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-4 no-scrollbar -mx-4 px-4">
                  <button
                    onClick={() => setSelectedCategory(null)}
                    className={`flex-shrink-0 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all border ${!selectedCategory ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20' : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'}`}
                  >
                    All Access
                  </button>
                  {categories.map(cat => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`flex-shrink-0 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all border ${selectedCategory === cat ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20' : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'}`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

              {/* Enhanced Services Grid */}
              <div className="grid grid-cols-1 gap-4">
                {sortedServices.length === 0 ? (
                  <div className="py-20 text-center space-y-4 bg-white/5 rounded-[32px] border border-dashed border-white/10">
                    <Search className="w-12 h-12 text-white/5 mx-auto" />
                    <div className="space-y-1">
                      <p className="text-sm font-black text-white uppercase tracking-tight">No Services Found</p>
                      <p className="text-[10px] text-white/20 font-bold uppercase tracking-widest">Try a different search or category</p>
                    </div>
                    <button 
                      onClick={() => {setSearchQuery(''); setSelectedCategory(null);}}
                      className="text-xs font-black text-blue-400 uppercase tracking-widest hover:underline"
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
                        import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.selectionChanged());
                      }}
                      className="group relative bg-white/5 border border-white/10 p-5 rounded-[28px] active:scale-[0.98] transition-all hover:bg-white/[0.08] hover:border-white/20 cursor-pointer overflow-hidden"
                    >
                      {/* Highlight Glow */}
                      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-blue-600/10 transition-colors"></div>
                      
                      <div className="relative z-10 flex justify-between items-start mb-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[8px] font-black text-blue-400 border-blue-500/20 uppercase tracking-widest px-2 py-0.5">
                              {service.categories?.name || service.category || 'General'}
                            </Badge>
                            {service.providers?.name && (
                              <Badge variant="outline" className="text-[8px] font-black text-white/20 border-white/5 uppercase tracking-widest px-2 py-0.5">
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
                                <Badge className="bg-green-500/10 text-green-500 border-green-500/20 text-[7px] font-black uppercase tracking-widest px-1.5 py-0.5 flex items-center gap-1">
                                  <span className="w-1 h-1 bg-green-500 rounded-full"></span> Good
                                </Badge>
                              )}
                              {service.health_status === 'Fair' && (
                                <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20 text-[7px] font-black uppercase tracking-widest px-1.5 py-0.5 flex items-center gap-1">
                                  <span className="w-1 h-1 bg-amber-500 rounded-full"></span> Fair
                                </Badge>
                              )}
                              {service.health_status === 'Poor' && (
                                <Badge className="bg-red-500/10 text-red-500 border-red-500/20 text-[7px] font-black uppercase tracking-widest px-1.5 py-0.5 flex items-center gap-1">
                                  <span className="w-1 h-1 bg-red-500 rounded-full"></span> Poor
                                </Badge>
                              )}
                              {(!service.health_status || service.health_status === 'Unknown') && (
                                <Badge className="bg-white/5 text-white/30 border-white/10 text-[7px] font-black uppercase tracking-widest px-1.5 py-0.5 flex items-center gap-1">
                                  <span className="w-1 h-1 bg-white/20 rounded-full"></span> Unknown
                                </Badge>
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
                          <h3 className="font-black text-white text-base sm:text-lg leading-tight group-hover:text-blue-400 transition-colors">{service.name}</h3>
                          
                          {/* Health Metrics Tooltip (Simplified for MiniApp) */}
                          {service.health_status !== 'Unknown' && service.health_metrics && (
                            <div className="mt-1 flex items-center gap-3">
                              <span className="text-[7px] font-black text-white/20 uppercase tracking-widest">
                                Success: {Math.round(service.health_metrics.success_rate)}%
                              </span>
                              {service.health_metrics.avg_completion_time > 0 && (
                                <span className="text-[7px] font-black text-white/20 uppercase tracking-widest">
                                  Avg: {Math.round(service.health_metrics.avg_completion_time)}m
                                </span>
                              )}
                            </div>
                          )}

                          {/* Guidance Message */}
                          {service.health_status === 'Poor' && (
                            <div className="mt-2 py-1 px-2 bg-red-500/10 border border-red-500/20 rounded-lg">
                              <p className="text-[8px] font-black text-red-500 uppercase tracking-widest">
                                Warning: Frequent issues detected.
                              </p>
                            </div>
                          )}
                          {service.health_status === 'Good' && (
                            <div className="mt-2 py-1 px-2 bg-green-500/10 border border-green-500/20 rounded-lg">
                              <p className="text-[8px] font-black text-green-500 uppercase tracking-widest">
                                Reassurance: Performing reliably.
                              </p>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-[14px] font-black text-white leading-none">
                            {(() => {
                              const price = getPrice(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100)));
                              return `${price.currency} ${price.amount.toFixed(2)}`;
                            })()}
                          </span>
                          <span className="text-[8px] font-black text-white/20 uppercase tracking-widest mt-1">Per 1k</span>
                        </div>
                      </div>
                      
                      <p className="relative z-10 text-white/40 text-[11px] leading-relaxed mb-6 line-clamp-2 font-medium">
                        {service.description || "Premium quality growth service with high retention and fast delivery."}
                      </p>
                      
                      <div className="relative z-10 flex items-center justify-between pt-5 border-t border-white/5">
                        <div className="flex gap-6">
                          <div className="flex flex-col">
                            <span className="text-[8px] font-black text-white/20 uppercase tracking-widest mb-1">Min Order</span>
                            <span className="text-xs font-black text-white/60">{service.min_qty.toLocaleString()}</span>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[8px] font-black text-white/20 uppercase tracking-widest mb-1">Max Order</span>
                            <span className="text-xs font-black text-white/60">{service.max_qty.toLocaleString()}</span>
                          </div>
                        </div>
                        <div className="w-10 h-10 rounded-2xl bg-white/5 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all group-hover:shadow-lg group-hover:shadow-blue-600/20">
                          <Plus className="w-4 h-4" />
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between px-1">
                <div className="space-y-1">
                  <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">Order Archives</h2>
                  <p className="text-[9px] font-bold text-blue-400/40 uppercase tracking-widest">{filteredOrders.length} records found</p>
                </div>
                <div className="flex gap-2 overflow-x-auto no-scrollbar max-w-[180px]">
                  {['all', 'pending', 'processing', 'in_progress', 'complete', 'refilling', 'failed', 'cancelled'].map((f) => (
                    <button
                      key={f}
                      onClick={() => setOrderFilter(f as any)}
                      className={`text-[8px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border transition-all whitespace-nowrap ${
                        orderFilter === f 
                          ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20' 
                          : 'bg-white/5 border-white/10 text-white/40'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {filteredOrders.length === 0 ? (
                  <div className="py-24 text-center space-y-4 bg-white/5 rounded-[40px] border border-dashed border-white/10">
                    <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto">
                      <History className="w-8 h-8 text-white/10" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-black text-white uppercase tracking-tight">Empty Archives</p>
                      <p className="text-[10px] text-white/20 font-bold uppercase tracking-widest">No {orderFilter !== 'all' ? orderFilter : ''} orders detected</p>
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
                      className="group bg-white/5 border border-white/10 p-5 rounded-[32px] hover:bg-white/[0.08] hover:border-white/20 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <div className="flex justify-between items-start mb-5">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[8px] font-black text-white/20 uppercase tracking-widest">#{order.id.slice(0, 8)}</span>
                            {order.provider_order_id && (
                              <span className="text-[8px] font-black text-blue-400/20 uppercase tracking-widest">PID: {order.provider_order_id}</span>
                            )}
                            <Badge className={`
                              uppercase text-[8px] font-black tracking-widest px-2 py-0.5 rounded-md
                              ${order.status === 'complete' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                                order.status === 'pending' || order.status === 'processing' || order.status === 'in_progress' ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20' : 
                                order.status === 'refilling' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
                                'bg-red-500/10 text-red-500 border border-red-500/20'}
                            `}>
                              {order.status}
                            </Badge>
                          </div>
                          <h3 className="font-black text-white text-sm uppercase leading-tight group-hover:text-blue-400 transition-colors">{order.services.name}</h3>
                          <span className="text-[8px] font-black text-white/20 uppercase tracking-widest">{order.services.providers?.name}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-black text-white">{(() => {
                            const price = getPrice(order.charge);
                            return `${price.currency} ${price.amount.toFixed(2)}`;
                          })()}</span>
                          <span className="text-[8px] font-black text-white/20 uppercase tracking-widest block mt-1">{new Date(order.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between pt-4 border-t border-white/5">
                        <div className="flex flex-col gap-1">
                          <div className="flex gap-4">
                            <div className="flex flex-col">
                              <span className="text-[8px] font-black text-white/20 uppercase tracking-widest mb-1">Quantity</span>
                              <span className="text-xs font-black text-white/60">{order.quantity.toLocaleString()}</span>
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[8px] font-black text-white/20 uppercase tracking-widest mb-1">Type</span>
                              <span className="text-xs font-black text-white/60 uppercase">Growth</span>
                            </div>
                          </div>
                          {order.refill_status && order.refill_status !== 'none' && (
                            <span className="text-[8px] font-black text-amber-500 uppercase tracking-widest">Refill: {order.refill_status}</span>
                          )}
                        </div>
                        <div className="flex gap-2">
                          {order.services.has_cancel && (order.status === 'pending' || order.status === 'processing') && (
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOrderAction(order.id, 'cancel');
                              }}
                              className="px-3 py-1.5 bg-red-500/10 text-red-500 rounded-lg text-[8px] font-black uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all"
                            >
                              Cancel
                            </button>
                          )}
                          {order.services.has_refill && order.status === 'complete' && (!order.refill_status || order.refill_status === 'none' || order.refill_status === 'failed') && (
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOrderAction(order.id, 'refill');
                              }}
                              className="px-3 py-1.5 bg-amber-500/10 text-amber-500 rounded-lg text-[8px] font-black uppercase tracking-widest hover:bg-amber-500 hover:text-white transition-all"
                            >
                              Refill
                            </button>
                          )}
                          <button className="flex items-center gap-2 px-4 py-2 bg-white/5 rounded-xl text-[9px] font-black uppercase tracking-widest text-white/40 group-hover:bg-blue-600 group-hover:text-white transition-all">
                            Reorder <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'tickets' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between px-1">
                <div className="space-y-1">
                  <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] flex items-center gap-2">
                    <MessageSquare className="w-3.5 h-3.5" /> Support Center
                  </h2>
                  <p className="text-[9px] font-bold text-white/20 uppercase tracking-widest">Active Tickets: {tickets.length}</p>
                </div>
                <button 
                  onClick={() => {
                    import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.impactOccurred('light'));
                    setShowTicketModal(true);
                  }}
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-white shadow-xl shadow-blue-600/20 transition-all active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" /> New Ticket
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {tickets.length === 0 ? (
                  <div className="py-20 text-center space-y-4 bg-white/5 rounded-[32px] border border-dashed border-white/10">
                    <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto">
                      <MessageSquare className="w-8 h-8 text-white/10" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-black text-white uppercase tracking-tight">No Tickets Yet</p>
                      <p className="text-[10px] text-white/20 font-bold uppercase tracking-widest">Need help? We&apos;re here for you.</p>
                    </div>
                    <button 
                      onClick={() => setShowTicketModal(true)}
                      className="text-xs font-black text-blue-400 uppercase tracking-widest hover:underline"
                    >
                      Create Your First Ticket
                    </button>
                  </div>
                ) : (
                  tickets.map(ticket => (
                    <div 
                      key={ticket.id} 
                      onClick={() => {
                        import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.impactOccurred('medium'));
                        setSelectedTicket(ticket);
                      }}
                      className="group bg-white/5 border border-white/10 p-5 rounded-[32px] hover:bg-white/[0.08] hover:border-white/20 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[8px] font-black text-blue-400 uppercase tracking-widest bg-blue-400/10 px-2 py-0.5 rounded-md">{ticket.category}</span>
                            <Badge className={`
                              uppercase text-[8px] font-black tracking-widest px-2 py-0.5 rounded-md
                              ${ticket.status === 'open' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                                ticket.status === 'pending' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' : 
                                'bg-white/10 text-white/40 border border-white/10'}
                            `}>
                              {ticket.status}
                            </Badge>
                          </div>
                          <h3 className="font-black text-white text-sm uppercase leading-tight group-hover:text-blue-400 transition-colors line-clamp-1">{ticket.subject}</h3>
                        </div>
                        <div className="bg-white/5 p-2 rounded-xl text-white/20 group-hover:text-blue-400 group-hover:bg-blue-400/10 transition-all">
                          <ChevronRight className="w-4 h-4" />
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between pt-4 border-t border-white/5">
                        <div className="flex items-center gap-2 text-white/20">
                          <History className="w-3 h-3" />
                          <span className="text-[9px] font-black uppercase tracking-widest">{new Date(ticket.created_at).toLocaleDateString()}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex -space-x-2">
                            {ticket.ticket_messages.slice(0, 3).map((_, i) => (
                              <div key={i} className="w-5 h-5 rounded-full border-2 border-[#0A0A0A] bg-gradient-to-tr from-blue-600 to-purple-600 flex items-center justify-center">
                                <UserIcon className="w-2 h-2 text-white" />
                              </div>
                            ))}
                          </div>
                          <span className="text-[9px] font-black text-white/40 uppercase tracking-widest">{ticket.ticket_messages.length} messages</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'refills' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between px-1">
                <div className="space-y-1">
                  <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] flex items-center gap-2">
                    <History className="w-3.5 h-3.5" /> Refill History
                  </h2>
                  <p className="text-[9px] font-bold text-white/20 uppercase tracking-widest">{refills.length} active refills</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {refills.length === 0 ? (
                  <div className="py-20 text-center space-y-4 bg-white/5 rounded-[32px] border border-dashed border-white/10">
                    <History className="w-8 h-8 text-white/10 mx-auto" />
                    <p className="text-sm font-black text-white uppercase">No Refills Found</p>
                  </div>
                ) : (
                  refills.map(order => (
                    <div key={order.id} className="bg-white/5 border border-white/10 p-5 rounded-[32px]">
                      <div className="flex justify-between items-start mb-4">
                        <div className="space-y-1">
                          <h3 className="font-black text-white text-sm uppercase">{order.services.name}</h3>
                          <Badge className="bg-amber-500/10 text-amber-500 text-[8px] uppercase tracking-widest">{order.refill_status}</Badge>
                        </div>
                        <span className="text-[8px] font-black text-white/20 uppercase">#{order.id.slice(0, 8)}</span>
                      </div>
                      {order.refill_history && order.refill_history.length > 0 && (
                        <div className="space-y-2 mt-4 pt-4 border-t border-white/5">
                          {order.refill_history.map((h: any, i: number) => (
                            <div key={i} className="flex justify-between items-center text-[9px] font-bold uppercase tracking-widest">
                              <span className="text-white/40">{new Date(h.time).toLocaleDateString()}</span>
                              <span className={h.status === 'completed' ? 'text-green-500' : 'text-white/20'}>{h.status}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'account' && (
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
                        className="w-24 h-24 rounded-[32px] border-4 border-white/20 shadow-2xl mx-auto object-cover" 
                      />
                    ) : (
                      <div className="w-24 h-24 bg-white/10 backdrop-blur-md rounded-[32px] flex items-center justify-center mx-auto border-4 border-white/20 shadow-2xl">
                        <UserIcon className="w-12 h-12 text-white" />
                      </div>
                    )}
                    <div className="absolute -bottom-2 -right-2 bg-green-500 w-6 h-6 rounded-full border-4 border-[#0A0A0A] shadow-lg"></div>
                  </div>
                  
                  <div className="space-y-1">
                    <h2 className="text-2xl font-black text-white uppercase tracking-tight">
                      {user?.first_name ? `${user.first_name} ${user.last_name || ''}` : `@${user?.username || 'Pilot'}`}
                    </h2>
                    <div className="flex items-center justify-center gap-2">
                      <Badge className="bg-white/10 hover:bg-white/20 text-white/80 border-none text-[9px] font-black uppercase tracking-widest px-3 py-1">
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
                <div className="bg-white/5 border border-white/10 p-6 rounded-[32px] backdrop-blur-md">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 bg-blue-500/10 rounded-xl flex items-center justify-center">
                      <Wallet className="w-4 h-4 text-blue-400" />
                    </div>
                    <span className="text-[10px] font-black text-white/20 uppercase tracking-widest">Balance</span>
                  </div>
                  <div className="text-2xl font-black text-white">{(() => {
                    const price = getPrice(user?.balance || 0);
                    return `${price.currency} ${price.amount.toFixed(2)}`;
                  })()}</div>
                  <p className="text-[9px] font-bold text-green-500/60 uppercase tracking-widest mt-1">Ready to boost</p>
                </div>
                
                <div className="bg-white/5 border border-white/10 p-6 rounded-[32px] backdrop-blur-md">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 bg-purple-500/10 rounded-xl flex items-center justify-center">
                      <ShoppingCart className="w-4 h-4 text-purple-400" />
                    </div>
                    <span className="text-[10px] font-black text-white/20 uppercase tracking-widest">Invested</span>
                  </div>
                  <div className="text-2xl font-black text-white">{(() => {
                    const price = getPrice(user?.spent_balance || 0);
                    return `${price.currency} ${price.amount.toFixed(2)}`;
                  })()}</div>
                  <p className="text-[9px] font-bold text-white/20 uppercase tracking-widest mt-1">Lifetime value</p>
                </div>
              </div>

              {/* Currency Selector */}
              <div className="space-y-4">
                <h3 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] px-1">Display Currency</h3>
                <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4">
                  {allowedCurrencies.map(curr => (
                    <button
                      key={curr}
                      onClick={() => handleCurrencyChange(curr)}
                      disabled={isUpdatingCurrency}
                      className={`flex-shrink-0 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border ${user?.currency === curr ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20' : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'}`}
                    >
                      {curr}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Actions */}
              <div className="space-y-4">
                <h3 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] px-1">Management</h3>
                <div className="grid grid-cols-1 gap-3">
                  <button className="flex items-center justify-between w-full bg-white/5 border border-white/10 p-5 rounded-[24px] hover:bg-white/10 transition-all active:scale-[0.98] group">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-blue-500/10 rounded-2xl flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all">
                        <Plus className="w-5 h-5 text-blue-500 group-hover:text-white" />
                      </div>
                      <div className="text-left">
                        <span className="text-sm font-black text-white uppercase tracking-tight block">Add Funds</span>
                        <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest">Instant top-up via bot</span>
                      </div>
                    </div>
                    <ExternalLink className="w-5 h-5 text-white/10 group-hover:text-white/40 transition-colors" />
                  </button>

                  <button 
                    onClick={() => setActiveTab('tickets')}
                    className="flex items-center justify-between w-full bg-white/5 border border-white/10 p-5 rounded-[24px] hover:bg-white/10 transition-all active:scale-[0.98] group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-purple-500/10 rounded-2xl flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-all">
                        <MessageSquare className="w-5 h-5 text-purple-500 group-hover:text-white" />
                      </div>
                      <div className="text-left">
                        <span className="text-sm font-black text-white uppercase tracking-tight block">Support Center</span>
                        <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest">{tickets.length} Active tickets</span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-white/10 group-hover:text-white/40 transition-colors" />
                  </button>

                  <button 
                    onClick={() => setActiveTab('history')}
                    className="flex items-center justify-between w-full bg-white/5 border border-white/10 p-5 rounded-[24px] hover:bg-white/10 transition-all active:scale-[0.98] group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-amber-500/10 rounded-2xl flex items-center justify-center group-hover:bg-amber-600 group-hover:text-white transition-all">
                        <History className="w-5 h-5 text-amber-500 group-hover:text-white" />
                      </div>
                      <div className="text-left">
                        <span className="text-sm font-black text-white uppercase tracking-tight block">Order History</span>
                        <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest">{orders.length} Total orders</span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-white/10 group-hover:text-white/40 transition-colors" />
                  </button>
                </div>
              </div>

              {/* System Info */}
              <div className="pt-4 text-center">
                <p className="text-[8px] font-black text-white/10 uppercase tracking-[0.4em]">BoostPilot v2.0.0 • Mobile First Experience</p>
              </div>
            </div>
          )}
        </main>

        {/* Bottom Navigation */}
        <nav className="fixed bottom-0 left-0 right-0 z-50 px-4 sm:px-6 pb-6 sm:pb-8 max-w-2xl mx-auto">
          <div className="bg-[#0A0A0A]/90 backdrop-blur-2xl border border-white/10 rounded-2xl sm:rounded-[32px] p-1.5 sm:p-2 flex items-center justify-between shadow-2xl shadow-black">
            <button 
              onClick={() => {
                import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.impactOccurred('light'));
                setActiveTab('services');
              }}
              className={`flex-1 flex flex-col items-center gap-1 py-2 sm:py-3 rounded-xl sm:rounded-2xl transition-all ${activeTab === 'services' ? 'text-blue-500 bg-white/5' : 'text-white/20'}`}
            >
              <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-widest">Store</span>
            </button>

            <button 
              onClick={() => {
                import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.impactOccurred('light'));
                setActiveTab('history');
              }}
              className={`flex-1 flex flex-col items-center gap-1 py-2 sm:py-3 rounded-xl sm:rounded-2xl transition-all ${activeTab === 'history' ? 'text-blue-500 bg-white/5' : 'text-white/20'}`}
            >
              <History className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-widest">Orders</span>
            </button>

            <button 
              onClick={() => {
                import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.impactOccurred('light'));
                setActiveTab('refills');
              }}
              className={`flex-1 flex flex-col items-center gap-1 py-2 sm:py-3 rounded-xl sm:rounded-2xl transition-all ${activeTab === 'refills' ? 'text-amber-500 bg-white/5' : 'text-white/20'}`}
            >
              <History className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-widest">Refills</span>
            </button>
            
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 -mt-8 sm:-mt-10 mx-2">
              <button
                onClick={() => {
                  import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.impactOccurred('medium'));
                  setActiveTab('services');
                  if (services.length > 0) setSelectedService(services[0]);
                }}
                className="w-full h-full bg-gradient-to-tr from-blue-600 to-purple-600 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-xl shadow-blue-600/30 active:scale-90 transition-transform border border-white/20"
              >
                <Plus className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
              </button>
            </div>

            <button 
              onClick={() => {
                import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.impactOccurred('light'));
                setActiveTab('tickets');
              }}
              className={`flex-1 flex flex-col items-center gap-1 py-2 sm:py-3 rounded-xl sm:rounded-2xl transition-all ${activeTab === 'tickets' ? 'text-blue-500 bg-white/5' : 'text-white/20'}`}
            >
              <TicketIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-widest">Support</span>
            </button>

            <button 
              onClick={() => {
                import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.impactOccurred('light'));
                setActiveTab('account');
              }}
              className={`flex-1 flex flex-col items-center gap-1 py-2 sm:py-3 rounded-xl sm:rounded-2xl transition-all ${activeTab === 'account' ? 'text-blue-500 bg-white/5' : 'text-white/20'}`}
            >
              <UserIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-widest">Account</span>
            </button>
          </div>
        </nav>

      {/* Order Modal */}
      {selectedService && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center">
          <div 
            className="absolute inset-0 bg-[#050505]/80 backdrop-blur-md animate-in fade-in duration-300" 
            onClick={() => setSelectedService(null)}
          ></div>
          <div className="relative w-full max-w-xl bg-[#0A0A0A] border-t border-white/10 rounded-t-[40px] p-6 sm:p-10 animate-in slide-in-from-bottom duration-500 shadow-2xl max-h-[95vh] overflow-y-auto no-scrollbar">
            <div className="w-12 h-1.5 bg-white/10 rounded-full mx-auto mb-8"></div>
            
            <div className="flex justify-between items-start mb-8">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px] font-black text-blue-400 border-blue-500/20 uppercase tracking-[0.2em] px-2.5 py-1">
                    {selectedService.category}
                  </Badge>
                  {selectedService.eta_hint && (
                    <span className="text-[10px] font-black text-green-500 uppercase tracking-widest flex items-center gap-1.5 bg-green-500/10 px-2.5 py-1 rounded-lg">
                      <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                      {selectedService.eta_hint}
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight tracking-tight uppercase">{selectedService.name}</h2>
              </div>
              <button 
                onClick={() => setSelectedService(null)} 
                className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all active:scale-90"
              >
                <X className="w-6 h-6 text-white/40" />
              </button>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-3xl p-5 mb-8">
              <p className="text-xs text-white/40 font-bold leading-relaxed uppercase tracking-tight">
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
                          <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.3em] flex items-center gap-2">
                            <Plus className="w-3.5 h-3.5" /> {field.label}
                          </label>
                          <span className="text-[9px] font-black text-blue-400/40 uppercase tracking-widest">
                            Min: {selectedService.min_qty.toLocaleString()}
                          </span>
                        </div>
                        <input
                          required
                          type="number"
                          min={selectedService.min_qty}
                          max={selectedService.max_qty}
                          placeholder={`e.g. ${selectedService.min_qty}`}
                          className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-[24px] text-sm font-black focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all placeholder:text-white/5"
                          value={orderFormData.quantity || ''}
                          onChange={(e) => setOrderFormData({ ...orderFormData, quantity: parseInt(e.target.value) || 0 })}
                        />
                      </div>
                    );
                  }

                  return (
                    <div key={field.key} className="space-y-3">
                      <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.3em] px-1 flex items-center gap-2">
                        {field.key === 'link' ? <ExternalLink className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />} {field.label}
                      </label>
                      {field.type === 'textarea' ? (
                        <textarea
                          required={selectedService.required_fields?.includes(field.key)}
                          placeholder={field.placeholder}
                          className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-[24px] text-sm font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all placeholder:text-white/5 min-h-[120px] resize-none"
                          value={value}
                          onChange={(e) => onChange(e.target.value)}
                        />
                      ) : field.type === 'select' ? (
                        <select
                          required={selectedService.required_fields?.includes(field.key)}
                          className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-[24px] text-sm font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all appearance-none"
                          value={value}
                          onChange={(e) => onChange(e.target.value)}
                        >
                          <option value="">Select {field.label}</option>
                          {(field as any).options?.map((opt: string) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          required={selectedService.required_fields?.includes(field.key) || field.key === 'link'}
                          type={field.type}
                          placeholder={field.placeholder}
                          className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-[24px] text-sm font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all placeholder:text-white/5"
                          value={value}
                          onChange={(e) => onChange(field.type === 'number' ? parseInt(e.target.value) || 0 : e.target.value)}
                        />
                      )}
                      {selectedService.field_descriptions?.[field.key] && (
                        <p className="text-[9px] font-medium text-white/20 px-4">
                          {selectedService.field_descriptions[field.key]}
                        </p>
                      )}
                    </div>
                  );
                });
              })()}

              <div className="space-y-3">
                <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.3em] px-1 flex items-center gap-2">
                  <TicketIcon className="w-3.5 h-3.5" /> Promo Code
                </label>
                <input
                  type="text"
                  placeholder="OPTIONAL"
                  className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-[24px] text-sm font-black focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all placeholder:text-white/5 uppercase"
                  value={orderFormData.promo_code}
                  onChange={(e) => setOrderFormData({ ...orderFormData, promo_code: e.target.value.toUpperCase() })}
                />
              </div>

              {/* Drip Feed Section */}
              {selectedService.has_drip && (
                <div className="p-5 bg-blue-500/5 border border-blue-500/10 rounded-3xl space-y-4 animate-in slide-in-from-top-4 duration-500">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse"></div>
                    <span className="text-[10px] font-black text-blue-500 uppercase tracking-[0.3em]">Drip-Feed Options</span>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.3em] px-1 flex items-center gap-2">
                        <RefreshCcw className="w-3.5 h-3.5" /> Runs
                      </label>
                      <input
                        type="number"
                        min="2"
                        placeholder="2+"
                        className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-[24px] text-sm font-black focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all placeholder:text-white/5"
                        value={orderFormData.runs || ''}
                        onChange={(e) => setOrderFormData({ ...orderFormData, runs: parseInt(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.3em] px-1 flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5" /> Interval (min)
                      </label>
                      <input
                        type="number"
                        min="1"
                        placeholder="Minutes"
                        className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-[24px] text-sm font-black focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all placeholder:text-white/5"
                        value={orderFormData.interval || ''}
                        onChange={(e) => setOrderFormData({ ...orderFormData, interval: parseInt(e.target.value) || 0 })}
                      />
                    </div>
                  </div>
                  <p className="text-[9px] font-bold text-white/30 uppercase leading-relaxed px-1">
                    * Total Quantity: {(orderFormData.runs || 1) * (orderFormData.quantity || 0)}
                  </p>
                </div>
              )}

              <div className="bg-gradient-to-br from-blue-600/10 to-purple-600/10 border border-white/5 p-6 rounded-[32px] space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em]">Service Rate</span>
                  <span className="text-xs font-black text-white/60">
                    {(() => {
                      const price = getPrice(selectedService.rate_per_1000_base * (1 + (getEffectiveMarkup(selectedService) / 100)));
                      return `${price.currency} ${price.amount.toFixed(2)}`;
                    })()} / 1k
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em]">Your Balance</span>
                  <span className="text-xs font-black text-blue-400">{(() => {
                    const price = getPrice(user?.balance || 0);
                    return `${price.currency} ${price.amount.toFixed(2)}`;
                  })()}</span>
                </div>
                <div className="pt-4 border-t border-white/5 flex justify-between items-end">
                  <div>
                    <span className="text-[10px] font-black text-white uppercase tracking-[0.3em] block mb-1">Total Payable</span>
                    <span className="text-3xl font-black text-white tracking-tighter">
                      {user?.currency} {calculatedCost.toFixed(3)}
                    </span>
                  </div>
                  {orderFormData.quantity > 0 && (
                    <div className="text-right">
                      <span className="text-[9px] font-black text-white/20 uppercase tracking-widest block mb-1">After Purchase</span>
                      <span className={`text-xs font-black ${(() => {
                        const balanceInCurrency = getPrice(user?.balance || 0).amount;
                        return balanceInCurrency >= calculatedCost ? 'text-green-500' : 'text-red-500';
                      })()}`}>
                        {user?.currency} {( (() => {
                          const balanceInCurrency = getPrice(user?.balance || 0).amount;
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
                onClick={() => import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.notificationOccurred('success'))}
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
              className="absolute inset-0 bg-[#050505]/80 backdrop-blur-md animate-in fade-in duration-300" 
              onClick={() => setShowTicketModal(false)}
            ></div>
            <div className="relative w-full max-w-xl bg-[#0A0A0A] border-t border-white/10 rounded-t-[40px] p-6 sm:p-10 animate-in slide-in-from-bottom duration-500 shadow-2xl max-h-[95vh] overflow-y-auto no-scrollbar">
              <div className="w-12 h-1.5 bg-white/10 rounded-full mx-auto mb-8"></div>
              
              <div className="flex justify-between items-start mb-8">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px] font-black text-blue-400 border-blue-500/20 uppercase tracking-[0.2em] px-2.5 py-1">
                      Support Request
                    </Badge>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight tracking-tight uppercase">Create Ticket</h2>
                  <p className="text-[10px] text-white/20 font-bold uppercase tracking-widest">Our team typically responds within 2-4 hours</p>
                </div>
                <button 
                  onClick={() => setShowTicketModal(false)} 
                  className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all active:scale-90"
                >
                  <X className="w-6 h-6 text-white/40" />
                </button>
              </div>

              <form onSubmit={handleCreateTicket} className="space-y-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.3em] px-1 flex items-center gap-2">
                    <MessageSquare className="w-3.5 h-3.5" /> Subject
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="E.G. ORDER #12345 NOT DELIVERED"
                    className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-[24px] text-sm font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all placeholder:text-white/5 uppercase"
                    value={ticketFormData.subject}
                    onChange={(e) => setTicketFormData({ ...ticketFormData, subject: e.target.value })}
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.3em] px-1 flex items-center gap-2">
                    <History className="w-3.5 h-3.5" /> Category
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {['general', 'order', 'payment', 'service'].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTicketFormData({ ...ticketFormData, category: cat })}
                        className={`py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest border transition-all ${
                          ticketFormData.category === cat 
                            ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20' 
                            : 'bg-white/5 border-white/10 text-white/40 hover:bg-white/10'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.3em] px-1 flex items-center gap-2">
                    <MessageSquare className="w-3.5 h-3.5" /> Message
                  </label>
                  <textarea
                    required
                    rows={4}
                    placeholder="DESCRIBE YOUR ISSUE IN DETAIL..."
                    className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-[24px] text-sm font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all placeholder:text-white/5 resize-none uppercase"
                    value={ticketFormData.message}
                    onChange={(e) => setTicketFormData({ ...ticketFormData, message: e.target.value })}
                  />
                </div>

                <button
                  type="submit"
                  disabled={isCreatingTicket}
                  onClick={() => import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.notificationOccurred('success'))}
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
              className="absolute inset-0 bg-[#050505]/80 backdrop-blur-md animate-in fade-in duration-300" 
              onClick={() => setSelectedTicket(null)}
            ></div>
            <div className="relative w-full max-w-xl bg-[#0A0A0A] border-t border-white/10 rounded-t-[40px] flex flex-col animate-in slide-in-from-bottom duration-500 shadow-2xl max-h-[95vh]">
              <div className="w-12 h-1.5 bg-white/10 rounded-full mx-auto my-4 flex-shrink-0"></div>
              
              <div className="p-6 sm:p-8 border-b border-white/5 flex justify-between items-center">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[8px] font-black text-blue-400 uppercase tracking-widest bg-blue-400/10 px-2 py-0.5 rounded-md">{selectedTicket.category}</span>
                    <Badge className={`
                      uppercase text-[8px] font-black tracking-widest px-2 py-0.5 rounded-md
                      ${selectedTicket.status === 'open' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                        selectedTicket.status === 'pending' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' : 
                        'bg-white/10 text-white/40 border border-white/10'}
                    `}>
                      {selectedTicket.status}
                    </Badge>
                  </div>
                  <h3 className="text-lg font-black text-white uppercase tracking-tight leading-tight">{selectedTicket.subject}</h3>
                </div>
                <button 
                  onClick={() => {
                    import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.impactOccurred('light'));
                    setSelectedTicket(null);
                  }}
                  className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all active:scale-90"
                >
                  <X className="w-6 h-6 text-white/40" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 no-scrollbar">
                {selectedTicket.ticket_messages.map(msg => (
                  <div key={msg.id} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[85%] p-5 rounded-[24px] text-xs font-bold leading-relaxed uppercase tracking-tight ${
                      msg.sender === 'user' 
                        ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-tr-none shadow-lg shadow-blue-600/10' 
                        : 'bg-white/5 text-white/60 border border-white/10 rounded-tl-none'
                    }`}>
                      {msg.message}
                    </div>
                    <div className="flex items-center gap-2 mt-2 px-1">
                      {msg.sender === 'admin' && (
                        <div className="w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center">
                          <UserIcon className="w-2 h-2 text-white" />
                        </div>
                      )}
                      <span className="text-[8px] font-black text-white/20 uppercase tracking-widest">
                        {msg.sender === 'admin' ? 'Support Agent' : 'You'} • {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-8 border-t border-white/5 bg-white/[0.02]">
                <div className="flex flex-col items-center gap-4">
                  <div className="flex items-center gap-3 text-white/20">
                    <Bell className="w-4 h-4" />
                    <p className="text-[10px] font-black uppercase tracking-widest text-center">
                      Replies are sent to your Telegram Bot
                    </p>
                  </div>
                  <button 
                    onClick={() => {
                      import('@twa-dev/sdk').then(sdk => sdk.default.HapticFeedback.impactOccurred('medium'));
                      window.open('https://t.me/BoostPilotBot', '_blank');
                    }}
                    className="w-full py-5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white transition-all flex items-center justify-center gap-2"
                  >
                    Open Support Bot <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
  );
}
