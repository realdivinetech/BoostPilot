'use client';

import { useEffect, useState, useMemo } from 'react';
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
import { Search, History, ShoppingCart, Wallet, ChevronRight, X, Ticket as TicketIcon, User as UserIcon, Bell, Plus, MessageSquare, ExternalLink } from 'lucide-react';

interface User {
  id: string;
  telegram_id: number;
  username: string;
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
  categories?: { markup_pct: number };
  platforms?: { markup_pct: number };
  providers?: { markup_pct: number };
}

interface Order {
  id: string;
  service_id: number;
  link: string;
  quantity: number;
  status: string;
  cost: number;
  currency: string;
  created_at: string;
  services: { name: string };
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

export default function MiniAppContent() {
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
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'home' | 'services' | 'history' | 'tickets' | 'account'>('home');
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'processing' | 'complete' | 'failed' | 'cancelled'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [orderFormData, setOrderFormData] = useState({ link: '', quantity: 0, promo_code: '' });
  const [isOrdering, setIsOrdering] = useState(false);
  const [isCreatingTicket, setIsCreatingTicket] = useState(false);
  const [ticketFormData, setTicketFormData] = useState({ subject: '', message: '', category: 'general' });
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  const calculatedCost = useMemo(() => {
    if (!selectedService) return 0;
    const markup = getEffectiveMarkup(selectedService);
    const rate = selectedService.rate_per_1000_base * (1 + (markup / 100));
    return (rate / 1000) * (orderFormData.quantity || 0);
  }, [selectedService, orderFormData.quantity]);

  const canPlaceOrder = useMemo(() => {
    if (!selectedService || !user) return false;
    const hasEnoughBalance = (user.balance || 0) >= calculatedCost;
    const withinLimits = (orderFormData.quantity || 0) >= selectedService.min_qty && (orderFormData.quantity || 0) <= selectedService.max_qty;
    return !isOrdering && hasEnoughBalance && withinLimits;
  }, [isOrdering, user, calculatedCost, orderFormData.quantity, selectedService]);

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
            
            const [userRes, servicesRes, ordersRes, announcementsRes, ticketsRes, promosRes] = await Promise.all([
              fetch('/api/miniapp/user', { headers }),
              fetch('/api/miniapp/services', { headers }),
              fetch('/api/miniapp/orders', { headers }),
              fetch('/api/miniapp/announcements', { headers }),
              fetch('/api/miniapp/tickets', { headers }),
              fetch('/api/miniapp/promos', { headers })
            ]);

            if (userRes.ok) setUser(await userRes.json());
            if (servicesRes.ok) setServices(await servicesRes.json());
            if (ordersRes.ok) setOrders(await ordersRes.json());
            if (announcementsRes.ok) setAnnouncements(await announcementsRes.json());
            if (ticketsRes.ok) setTickets(await ticketsRes.json());
            if (promosRes.ok) setPromos(await promosRes.json());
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
    const cats = new Set(services.map(s => s.category));
    return Array.from(cats).sort();
  }, [services]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders;
    return orders.filter(o => o.status === orderFilter);
  }, [orders, orderFilter]);

  const filteredServices = useMemo(() => {
    return services.filter(s => {
      const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          s.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = !selectedCategory || s.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [services, searchQuery, selectedCategory]);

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
          promo_code: orderFormData.promo_code
        })
      });

      if (res.ok) {
        WebApp.HapticFeedback.notificationOccurred('success');
        setSelectedService(null);
        setOrderFormData({ link: '', quantity: 0, promo_code: '' });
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
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin"></div>
          <span className="text-white/40 text-xs font-black uppercase tracking-widest">Initializing</span>
        </div>
      </div>
    );
  }

  // If we reach here, user is authenticated
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#8E2DE2] to-[#F64f59] text-white pb-24 overflow-x-hidden selection:bg-white/20">
      {/* Header */}
      <div className="p-4 sm:p-6 flex items-center justify-between sticky top-0 bg-[#8E2DE2]/20 backdrop-blur-xl z-10 border-b border-white/10">
        <div className="space-y-0.5">
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">BoostPilot</h1>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-green-400 animate-pulse"></span>
            <p className="text-[10px] sm:text-xs font-bold text-white/60 uppercase tracking-widest">
              ID: {user?.telegram_id || 'Authenticating...'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="relative p-2.5 bg-white/10 rounded-2xl hover:bg-white/20 transition-all border border-white/10 active:scale-95">
            <Bell className="h-5 w-5" />
            <span className="absolute top-2.5 right-2.5 h-2 w-2 bg-pink-400 rounded-full border border-purple-600"></span>
          </button>
        </div>
      </div>

      <div className="relative z-10 max-w-2xl mx-auto">
        {/* Header */}
        <header className="sticky top-0 z-40 bg-[#050505]/80 backdrop-blur-xl border-b border-white/5 px-4 sm:px-6 py-4 sm:py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-lg sm:rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20">
                <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-black tracking-tight text-white leading-none mb-0.5 sm:mb-1">BOOSTPILOT</h1>
                <span className="text-[8px] sm:text-[10px] font-black text-blue-400 uppercase tracking-[0.2em]">Social Engine</span>
              </div>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[8px] sm:text-[10px] font-black text-white/30 uppercase tracking-widest mb-0.5 sm:mb-1">Funds</span>
              <div className="flex items-center gap-1.5 sm:gap-2 bg-white/5 border border-white/10 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg">
                <Wallet className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-400" />
                <span className="text-xs sm:text-sm font-black text-white">{user?.currency} {user?.balance.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </header>

        <main className="px-4 sm:px-6 pt-6 sm:pt-8 pb-32">
          {activeTab === 'home' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Hero / Welcome */}
              <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 to-purple-700 rounded-[32px] p-6 sm:p-8 shadow-2xl shadow-blue-600/20 border border-white/20">
                <div className="relative z-10 space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight">Welcome back, {user?.username || 'Pilot'}!</h2>
                    <p className="text-white/60 text-xs sm:text-sm font-bold uppercase tracking-widest">Ready to boost your presence?</p>
                  </div>
                  <div className="flex gap-4 pt-2">
                    <button 
                      onClick={() => setActiveTab('services')}
                      className="px-6 py-3 bg-white text-blue-600 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-blue-50 transition-colors active:scale-95"
                    >
                      Explore Services
                    </button>
                  </div>
                </div>
                {/* Abstract shape */}
                <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/5 border border-white/10 p-5 rounded-2xl">
                  <span className="text-[8px] font-black text-white/30 uppercase tracking-widest block mb-1">Total Orders</span>
                  <span className="text-2xl font-black text-white">{orders.length}</span>
                </div>
                <div className="bg-white/5 border border-white/10 p-5 rounded-2xl">
                  <span className="text-[8px] font-black text-white/30 uppercase tracking-widest block mb-1">Total Spent</span>
                  <span className="text-2xl font-black text-white">{user?.currency} {user?.spent_balance.toFixed(2)}</span>
                </div>
              </div>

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
                              {promo.discount_type === 'percent' ? `${promo.value}% OFF` : `${user?.currency}${promo.value} OFF`}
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
            <div className="space-y-6 sm:space-y-8">
              {/* Announcements */}
              {announcements.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] px-1 flex items-center gap-2">
                    <Bell className="w-3 h-3" /> Latest Updates
                  </h2>
                  <div className="space-y-2">
                    {announcements.map(ann => (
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
                        <p className="text-[10px] text-white/40 leading-relaxed">{ann.content}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Search */}
              <div className="relative group">
                <Search className="absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20 group-focus-within:text-blue-500 transition-colors" />
                <input 
                  type="text"
                  placeholder="Search premium services..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl sm:rounded-2xl py-3.5 sm:py-4 pl-10 sm:pl-12 pr-4 sm:pr-6 text-sm focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:text-white/10"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Categories */}
              <div className="space-y-3 sm:space-y-4">
                <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] px-1">Categories</h2>
                <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
                  <button
                    onClick={() => setSelectedCategory(null)}
                    className={`px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-widest whitespace-nowrap transition-all border ${!selectedCategory ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20' : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'}`}
                  >
                    All Services
                  </button>
                  {categories.map(cat => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-widest whitespace-nowrap transition-all border ${selectedCategory === cat ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20' : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'}`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Services Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {filteredServices.map(service => (
                  <div 
                    key={service.id}
                    onClick={() => setSelectedService(service)}
                    className="group bg-white/5 border border-white/10 p-4 sm:p-5 rounded-2xl sm:rounded-[24px] active:scale-[0.98] transition-all hover:bg-white/[0.07] hover:border-white/20 cursor-pointer"
                  >
                    <div className="flex justify-between items-start mb-3 sm:mb-4">
                      <div className="space-y-0.5 sm:space-y-1">
                        <span className="text-[8px] sm:text-[10px] font-black text-blue-400 uppercase tracking-widest">{service.category}</span>
                        <h3 className="font-black text-white text-base sm:text-lg leading-tight line-clamp-1">{service.name}</h3>
                      </div>
                      <div className="bg-blue-600/20 text-blue-400 px-2 sm:px-3 py-1 rounded-lg border border-blue-500/20 flex-shrink-0">
                        <span className="text-[10px] sm:text-xs font-black">${(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100))).toFixed(2)}</span>
                      </div>
                    </div>
                    <p className="text-white/40 text-[10px] sm:text-xs leading-relaxed mb-4 sm:mb-5 line-clamp-2 h-8 sm:h-10">{service.description}</p>
                    <div className="flex items-center justify-between pt-3 sm:pt-4 border-t border-white/5">
                      <div className="flex gap-3 sm:gap-4">
                        <div className="flex flex-col">
                          <span className="text-[7px] sm:text-[8px] font-black text-white/20 uppercase tracking-widest mb-0.5">Rate/1k</span>
                          <span className="text-[9px] sm:text-[10px] font-bold text-white/60">${(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100))).toFixed(2)}</span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[7px] sm:text-[8px] font-black text-white/20 uppercase tracking-widest mb-0.5">Min Qty</span>
                          <span className="text-[9px] sm:text-[10px] font-bold text-white/60">{service.min_qty.toLocaleString()}</span>
                        </div>
                      </div>
                      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all">
                        <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">Order History</h2>
                <div className="flex gap-2 overflow-x-auto no-scrollbar max-w-[200px]">
                  {['all', 'pending', 'processing', 'complete'].map((f) => (
                    <button
                      key={f}
                      onClick={() => setOrderFilter(f as any)}
                      className={`text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-md border transition-all whitespace-nowrap ${
                        orderFilter === f 
                          ? 'bg-blue-600 border-blue-400 text-white' 
                          : 'bg-white/5 border-white/10 text-white/40'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:gap-4">
                {filteredOrders.length === 0 ? (
                  <div className="py-12 text-center bg-white/5 rounded-2xl border border-white/10">
                    <History className="w-8 h-8 text-white/10 mx-auto mb-3" />
                    <p className="text-xs text-white/20 font-bold uppercase tracking-widest">No {orderFilter !== 'all' ? orderFilter : ''} orders yet</p>
                  </div>
                ) : (
                  filteredOrders.map(order => (
                    <div key={order.id} className="bg-white/5 border border-white/10 p-4 sm:p-5 rounded-2xl sm:rounded-[24px]">
                      <div className="flex justify-between items-start mb-4">
                        <div className="space-y-1">
                          <h3 className="font-black text-white text-xs sm:text-sm line-clamp-1">{order.services.name}</h3>
                          <span className="text-[9px] sm:text-[10px] font-bold text-white/20">{new Date(order.created_at).toLocaleString()}</span>
                        </div>
                        <Badge className={`
                          uppercase text-[8px] sm:text-[10px] font-black tracking-widest px-2 sm:px-3 py-0.5 sm:py-1 rounded-lg
                          ${order.status === 'complete' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                            order.status === 'pending' || order.status === 'processing' ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20' : 
                            'bg-red-500/10 text-red-500 border border-red-500/20'}
                        `}>
                          {order.status}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between pt-3 sm:pt-4 border-t border-white/5">
                        <div className="flex gap-4 sm:gap-6">
                          <div className="flex flex-col">
                            <span className="text-[7px] sm:text-[8px] font-black text-white/20 uppercase tracking-widest mb-0.5">Quantity</span>
                            <span className="text-[9px] sm:text-[10px] font-bold text-white/60">{order.quantity.toLocaleString()}</span>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[7px] sm:text-[8px] font-black text-white/20 uppercase tracking-widest mb-0.5">Total Cost</span>
                            <span className="text-[9px] sm:text-[10px] font-bold text-white/60">{order.currency} {order.cost.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'tickets' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">Support Tickets</h2>
                <button 
                  onClick={() => setShowTicketModal(true)}
                  className="flex items-center gap-2 bg-blue-600 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest text-white shadow-lg shadow-blue-600/20"
                >
                  <Plus className="w-3 h-3" /> New Ticket
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:gap-4">
                {tickets.length === 0 ? (
                  <div className="py-12 text-center bg-white/5 rounded-2xl border border-white/10">
                    <MessageSquare className="w-8 h-8 text-white/10 mx-auto mb-3" />
                    <p className="text-xs text-white/20 font-bold uppercase tracking-widest">No tickets yet</p>
                  </div>
                ) : (
                  tickets.map(ticket => (
                    <div 
                      key={ticket.id} 
                      onClick={() => setSelectedTicket(ticket)}
                      className="bg-white/5 border border-white/10 p-4 sm:p-5 rounded-2xl sm:rounded-[24px] cursor-pointer hover:bg-white/10 transition-all"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="space-y-1">
                          <span className="text-[8px] font-black text-blue-400 uppercase tracking-widest">{ticket.category}</span>
                          <h3 className="font-black text-white text-xs sm:text-sm line-clamp-1">{ticket.subject}</h3>
                        </div>
                        <Badge className={`
                          uppercase text-[8px] font-black tracking-widest px-2 py-0.5 rounded-lg
                          ${ticket.status === 'open' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                            ticket.status === 'pending' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' : 
                            'bg-white/10 text-white/40 border border-white/10'}
                        `}>
                          {ticket.status}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-white/5">
                        <span className="text-[9px] font-bold text-white/20">{new Date(ticket.created_at).toLocaleDateString()}</span>
                        <div className="flex items-center gap-1.5">
                          <MessageSquare className="w-3 h-3 text-white/20" />
                          <span className="text-[9px] font-bold text-white/20">{ticket.ticket_messages.length} replies</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'account' && (
            <div className="space-y-8">
              <div className="bg-gradient-to-br from-blue-600 to-purple-600 rounded-[32px] p-8 text-center relative overflow-hidden shadow-2xl shadow-blue-600/20">
                <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '24px 24px' }}></div>
                <div className="relative z-10">
                  <div className="w-20 h-20 bg-white/10 backdrop-blur-md rounded-full flex items-center justify-center mx-auto mb-4 border border-white/20">
                    <UserIcon className="w-10 h-10 text-white" />
                  </div>
                  <h2 className="text-xl font-black text-white uppercase tracking-tight mb-1">@{user?.username || 'user'}</h2>
                  <p className="text-white/60 text-[10px] font-black uppercase tracking-[0.2em]">Loyal Customer</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/5 border border-white/10 p-5 rounded-3xl">
                  <span className="text-[8px] font-black text-white/20 uppercase tracking-widest mb-1 block">Balance</span>
                  <div className="text-lg font-black text-white">{user?.currency} {user?.balance.toFixed(2)}</div>
                </div>
                <div className="bg-white/5 border border-white/10 p-5 rounded-3xl">
                  <span className="text-[8px] font-black text-white/20 uppercase tracking-widest mb-1 block">Spent</span>
                  <div className="text-lg font-black text-white">{user?.currency} {user?.spent_balance?.toFixed(2) || '0.00'}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div className="bg-white/5 border border-white/10 p-5 rounded-3xl">
                  <span className="text-[8px] font-black text-white/20 uppercase tracking-widest mb-1 block">Total Orders</span>
                  <div className="text-lg font-black text-white">{orders.length}</div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] px-1">Quick Actions</h3>
                <div className="grid grid-cols-1 gap-2">
                  <button className="flex items-center justify-between w-full bg-white/5 border border-white/10 p-4 rounded-2xl hover:bg-white/10 transition-all">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-blue-500/10 rounded-lg flex items-center justify-center">
                        <Wallet className="w-4 h-4 text-blue-500" />
                      </div>
                      <span className="text-xs font-black text-white uppercase tracking-tight">Add Funds</span>
                    </div>
                    <ExternalLink className="w-4 h-4 text-white/20" />
                  </button>
                  <button 
                    onClick={() => setActiveTab('tickets')}
                    className="flex items-center justify-between w-full bg-white/5 border border-white/10 p-4 rounded-2xl hover:bg-white/10 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-purple-500/10 rounded-lg flex items-center justify-center">
                        <MessageSquare className="w-4 h-4 text-purple-500" />
                      </div>
                      <span className="text-xs font-black text-white uppercase tracking-tight">Contact Support</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-white/20" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Bottom Navigation */}
        <nav className="fixed bottom-0 left-0 right-0 z-50 px-4 sm:px-6 pb-6 sm:pb-8 max-w-2xl mx-auto">
          <div className="bg-[#0A0A0A]/90 backdrop-blur-2xl border border-white/10 rounded-2xl sm:rounded-[32px] p-1.5 sm:p-2 flex items-center justify-between shadow-2xl shadow-black">
            <button 
              onClick={() => setActiveTab('services')}
              className={`flex-1 flex flex-col items-center gap-1 py-2 sm:py-3 rounded-xl sm:rounded-2xl transition-all ${activeTab === 'services' ? 'text-blue-500 bg-white/5' : 'text-white/20'}`}
            >
              <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-widest">Store</span>
            </button>

            <button 
              onClick={() => setActiveTab('history')}
              className={`flex-1 flex flex-col items-center gap-1 py-2 sm:py-3 rounded-xl sm:rounded-2xl transition-all ${activeTab === 'history' ? 'text-blue-500 bg-white/5' : 'text-white/20'}`}
            >
              <History className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-widest">Orders</span>
            </button>
            
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 -mt-8 sm:-mt-10 mx-2">
              <button
                onClick={() => {
                  setActiveTab('services');
                  if (services.length > 0) setSelectedService(services[0]);
                }}
                className="w-full h-full bg-gradient-to-tr from-blue-600 to-purple-600 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-xl shadow-blue-600/30 active:scale-90 transition-transform border border-white/20"
              >
                <Plus className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
              </button>
            </div>

            <button 
              onClick={() => setActiveTab('tickets')}
              className={`flex-1 flex flex-col items-center gap-1 py-2 sm:py-3 rounded-xl sm:rounded-2xl transition-all ${activeTab === 'tickets' ? 'text-blue-500 bg-white/5' : 'text-white/20'}`}
            >
              <TicketIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-widest">Support</span>
            </button>

            <button 
              onClick={() => setActiveTab('account')}
              className={`flex-1 flex flex-col items-center gap-1 py-2 sm:py-3 rounded-xl sm:rounded-2xl transition-all ${activeTab === 'account' ? 'text-blue-500 bg-white/5' : 'text-white/20'}`}
            >
              <UserIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-widest">Account</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Order Modal */}
      {selectedService && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-[#050505]/90 backdrop-blur-sm" onClick={() => setSelectedService(null)}></div>
          <div className="relative w-full max-w-lg bg-[#0A0A0A] border-t sm:border border-white/10 rounded-t-[32px] sm:rounded-[32px] p-6 sm:p-8 animate-in slide-in-from-bottom duration-300 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="w-10 h-1 bg-white/10 rounded-full mx-auto mb-6 sm:hidden"></div>
            
            <div className="flex justify-between items-start mb-6 sm:mb-8">
              <div className="space-y-1 sm:space-y-2">
                <span className="text-[8px] sm:text-[10px] font-black text-blue-400 uppercase tracking-[0.2em]">{selectedService.category}</span>
                <h2 className="text-xl sm:text-2xl font-black text-white leading-tight">{selectedService.name}</h2>
                {selectedService.eta_hint && (
                  <div className="flex items-center gap-1.5 mt-1">
                    <Bell className="w-3 h-3 text-blue-400" />
                    <span className="text-[10px] font-bold text-blue-400/80 uppercase tracking-widest">{selectedService.eta_hint}</span>
                  </div>
                )}
                {selectedService.description && (
                  <p className="mt-3 text-xs text-white/40 font-medium leading-relaxed line-clamp-3">
                    {selectedService.description}
                  </p>
                )}
              </div>
              <button onClick={() => setSelectedService(null)} className="p-2 hover:bg-white/5 rounded-full transition-colors">
                <X className="w-5 h-5 sm:w-6 sm:h-6 text-white/20" />
              </button>
            </div>

            <form onSubmit={handlePlaceOrder} className="space-y-5 sm:space-y-6">
              <div className="space-y-1.5 sm:space-y-2">
                <label className="text-[8px] sm:text-[10px] font-black text-white/40 uppercase tracking-[0.2em] px-1">Target Link</label>
                <input
                  required
                  type="url"
                  placeholder="https://instagram.com/p/..."
                  className="w-full px-4 sm:px-5 py-3.5 sm:py-4 bg-white/5 border border-white/10 rounded-xl sm:rounded-2xl text-sm focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:text-white/10"
                  value={orderFormData.link}
                  onChange={(e) => setOrderFormData({ ...orderFormData, link: e.target.value })}
                />
              </div>

              <div className="space-y-1.5 sm:space-y-2">
                <div className="flex justify-between items-center px-1">
                  <label className="text-[8px] sm:text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">Quantity</label>
                  <span className="text-[8px] sm:text-[9px] font-bold text-white/20 uppercase tracking-widest">
                    Limit: {selectedService.min_qty.toLocaleString()} - {selectedService.max_qty.toLocaleString()}
                  </span>
                </div>
                <input
                  required
                  type="number"
                  min={selectedService.min_qty}
                  max={selectedService.max_qty}
                  className="w-full px-4 sm:px-5 py-3.5 sm:py-4 bg-white/5 border border-white/10 rounded-xl sm:rounded-2xl text-sm focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:text-white/10"
                  value={orderFormData.quantity || ''}
                  onChange={(e) => setOrderFormData({ ...orderFormData, quantity: parseInt(e.target.value) || 0 })}
                />
              </div>

              <div className="space-y-1.5 sm:space-y-2">
                <label className="text-[8px] sm:text-[10px] font-black text-white/40 uppercase tracking-[0.2em] px-1">Promo Code (Optional)</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="ENTER CODE"
                    className="w-full px-4 sm:px-5 py-3.5 sm:py-4 bg-white/5 border border-white/10 rounded-xl sm:rounded-2xl text-sm focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:text-white/10 uppercase font-bold"
                    value={orderFormData.promo_code}
                    onChange={(e) => setOrderFormData({ ...orderFormData, promo_code: e.target.value.toUpperCase() })}
                  />
                  <TicketIcon className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/10" />
                </div>
              </div>

              <div className="bg-gradient-to-r from-blue-500/5 to-purple-500/5 border border-white/5 p-4 sm:p-5 rounded-2xl sm:rounded-[24px] flex justify-between items-center mb-6 sm:mb-8">
                <div>
                  <span className="text-[8px] sm:text-[10px] font-black text-white/30 uppercase tracking-widest block mb-0.5">Est. Total</span>
                  <span className="text-xl sm:text-2xl font-black text-white">
                    ${calculatedCost.toFixed(3)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[8px] sm:text-[10px] font-black text-white/30 uppercase tracking-widest block mb-0.5">Balance</span>
                  <span className="text-sm sm:text-base font-black text-blue-400">
                    {user?.currency} {user?.balance.toFixed(2)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={!canPlaceOrder}
                className="w-full py-4 sm:py-6 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-black uppercase tracking-[0.2em] rounded-xl sm:rounded-2xl shadow-xl shadow-blue-600/20 border border-white/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100"
              >
                {isOrdering ? (
                  <div className="flex items-center gap-3">
                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                    <span>Processing...</span>
                  </div>
                ) : (
                  <span>Initialize Order</span>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

        {/* Create Ticket Modal */}
        {showTicketModal && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="bg-[#0A0A0A] w-full max-w-lg rounded-[32px] border border-white/10 p-6 sm:p-8 animate-in slide-in-from-bottom duration-300">
              <div className="flex justify-between items-center mb-6">
                <div className="space-y-1">
                  <h3 className="text-lg font-black text-white uppercase tracking-tight">Create Ticket</h3>
                  <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest">We&apos;ll respond as soon as possible</p>
                </div>
                <button onClick={() => setShowTicketModal(false)} className="p-2 hover:bg-white/5 rounded-full transition-colors">
                  <X className="w-5 h-5 text-white/40" />
                </button>
              </div>

              <form onSubmit={handleCreateTicket} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em] ml-1">Subject</label>
                  <input
                    required
                    type="text"
                    value={ticketFormData.subject}
                    onChange={(e) => setTicketFormData({ ...ticketFormData, subject: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="Briefly describe your issue"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em] ml-1">Category</label>
                  <select
                    value={ticketFormData.category}
                    onChange={(e) => setTicketFormData({ ...ticketFormData, category: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-blue-500/50 transition-colors appearance-none"
                  >
                    <option value="general" className="bg-[#0A0A0A]">General Inquiry</option>
                    <option value="order" className="bg-[#0A0A0A]">Order Issue</option>
                    <option value="payment" className="bg-[#0A0A0A]">Payment Problem</option>
                    <option value="service" className="bg-[#0A0A0A]">Service Request</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em] ml-1">Message</label>
                  <textarea
                    required
                    rows={4}
                    value={ticketFormData.message}
                    onChange={(e) => setTicketFormData({ ...ticketFormData, message: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-blue-500/50 transition-colors resize-none"
                    placeholder="Provide more details..."
                  />
                </div>

                <button
                  type="submit"
                  disabled={isCreatingTicket}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-black uppercase tracking-widest py-4 rounded-2xl shadow-xl shadow-blue-600/20 transition-all active:scale-95"
                >
                  {isCreatingTicket ? 'Creating...' : 'Submit Ticket'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Ticket Detail Modal */}
        {selectedTicket && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="bg-[#0A0A0A] w-full max-w-lg h-[80vh] flex flex-col rounded-[32px] border border-white/10 animate-in slide-in-from-bottom duration-300">
              <div className="p-6 border-b border-white/10 flex justify-between items-center">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[8px] font-black text-blue-400 uppercase tracking-widest">{selectedTicket.category}</span>
                    <Badge className="text-[8px] font-black px-1.5 py-0 rounded-md bg-white/5 text-white/40 border-white/10 uppercase">{selectedTicket.status}</Badge>
                  </div>
                  <h3 className="text-sm font-black text-white uppercase tracking-tight">{selectedTicket.subject}</h3>
                </div>
                <button onClick={() => setSelectedTicket(null)} className="p-2 hover:bg-white/5 rounded-full transition-colors">
                  <X className="w-5 h-5 text-white/40" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {selectedTicket.ticket_messages.map(msg => (
                  <div key={msg.id} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[85%] p-4 rounded-2xl text-xs leading-relaxed ${
                      msg.sender === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white/5 text-white/60 border border-white/10 rounded-tl-none'
                    }`}>
                      {msg.message}
                    </div>
                    <span className="text-[8px] font-bold text-white/20 mt-1 uppercase tracking-widest px-1">
                      {msg.sender === 'admin' ? 'Support Agent' : 'You'} • {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>

              <div className="p-6 border-t border-white/10">
                <p className="text-[9px] text-white/20 font-bold uppercase text-center tracking-widest">
                  Reply via the Telegram bot for faster response
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
  );
}
