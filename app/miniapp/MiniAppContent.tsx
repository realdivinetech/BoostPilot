'use client';

import { useEffect, useState, useMemo } from 'react';
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, History, ShoppingCart, Wallet, ChevronRight, X } from 'lucide-react';

interface User {
  id: string;
  telegram_id: number;
  username: string;
  balance: number;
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
  markup_pct: number;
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

export default function MiniAppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'services' | 'history'>('services');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [orderFormData, setOrderFormData] = useState({ link: '', quantity: 0 });
  const [isOrdering, setIsOrdering] = useState(false);

  useEffect(() => {
    // Dynamically import WebApp only on client side
    const initWebApp = async () => {
      const WebApp = (await import('@twa-dev/sdk')).default;
      WebApp.ready();
      WebApp.expand();
      
      const fetchData = async () => {
        const initData = WebApp.initData;
        if (!initData) {
          setLoading(false);
          return;
        }

        try {
          const headers = { 'x-telegram-init-data': initData };
          
          const [userRes, servicesRes, ordersRes] = await Promise.all([
            fetch('/api/miniapp/user', { headers }),
            fetch('/api/miniapp/services', { headers }),
            fetch('/api/miniapp/orders', { headers })
          ]);

          if (userRes.ok) setUser(await userRes.json());
          if (servicesRes.ok) setServices(await servicesRes.json());
          if (ordersRes.ok) setOrders(await ordersRes.json());
        } catch (error) {
          console.error('Failed to fetch data:', error);
        } finally {
          setLoading(false);
        }
      };

      fetchData();
    };

    initWebApp();
  }, []);

  const categories = useMemo(() => {
    const cats = new Set(services.map(s => s.category));
    return Array.from(cats).sort();
  }, [services]);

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
          quantity: orderFormData.quantity
        })
      });

      if (res.ok) {
        WebApp.HapticFeedback.notificationOccurred('success');
        setSelectedService(null);
        setOrderFormData({ link: '', quantity: 0 });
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

  if (!user && !loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center p-8 text-center">
        <div className="space-y-4">
          <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto">
            <X className="w-10 h-10 text-red-500" />
          </div>
          <h1 className="text-xl font-black text-white uppercase tracking-tight">Access Denied</h1>
          <p className="text-white/40 text-sm leading-relaxed">Please open this app through the official BoostPilot Telegram Bot.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-white pb-32 selection:bg-blue-500/30 overflow-x-hidden">
      {/* AliPanel Style Background */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/10 via-purple-900/10 to-slate-950"></div>
        <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-blue-600/10 blur-[140px] rounded-full"></div>
        <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-purple-600/10 blur-[140px] rounded-full"></div>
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

        <main className="px-4 sm:px-6 pt-6 sm:pt-8">
          {activeTab === 'services' ? (
            <div className="space-y-6 sm:space-y-8">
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
                        <span className="text-[10px] sm:text-xs font-black">${(service.rate_per_1000_base * (1 + (service.markup_pct / 100))).toFixed(2)}</span>
                      </div>
                    </div>
                    <p className="text-white/40 text-[10px] sm:text-xs leading-relaxed mb-4 sm:mb-5 line-clamp-2 h-8 sm:h-10">{service.description}</p>
                    <div className="flex items-center justify-between pt-3 sm:pt-4 border-t border-white/5">
                      <div className="flex gap-3 sm:gap-4">
                        <div className="flex flex-col">
                          <span className="text-[7px] sm:text-[8px] font-black text-white/20 uppercase tracking-widest mb-0.5">Rate/1k</span>
                          <span className="text-[9px] sm:text-[10px] font-bold text-white/60">${(service.rate_per_1000_base * (1 + (service.markup_pct / 100))).toFixed(2)}</span>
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
          ) : (
            <div className="space-y-6">
              <h2 className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] px-1">Order History</h2>
              <div className="grid grid-cols-1 gap-3 sm:gap-4">
                {orders.map(order => (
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
                ))}
              </div>
            </div>
          )}
        </main>

        {/* Bottom Navigation */}
        <nav className="fixed bottom-0 left-0 right-0 z-50 px-4 sm:px-6 pb-6 sm:pb-8 max-w-2xl mx-auto">
          <div className="bg-[#0A0A0A]/90 backdrop-blur-2xl border border-white/10 rounded-2xl sm:rounded-[32px] p-1.5 sm:p-2 flex items-center justify-between shadow-2xl shadow-black">
            <button 
              onClick={() => setActiveTab('services')}
              className={`flex-1 flex flex-col items-center gap-1 py-2 sm:py-3 rounded-xl sm:rounded-2xl transition-all ${activeTab === 'services' ? 'text-blue-500' : 'text-white/20'}`}
            >
              <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-widest">Store</span>
            </button>
            
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 -mt-8 sm:-mt-10">
              <button
                onClick={() => {
                  setActiveTab('services');
                  if (services.length > 0) setSelectedService(services[0]);
                }}
                className="w-full h-full bg-gradient-to-tr from-blue-600 to-purple-600 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-xl shadow-blue-600/30 active:scale-90 transition-transform border border-white/20"
              >
                <ShoppingCart className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
                <div className="absolute -top-8 sm:-top-10 left-1/2 -translate-x-1/2 whitespace-nowrap bg-blue-600 text-[8px] sm:text-[10px] font-black px-2 sm:px-3 py-1 rounded-lg border border-blue-400 animate-bounce">
                  FAST ORDER
                </div>
              </button>
            </div>

            <button 
              onClick={() => setActiveTab('history')}
              className={`flex-1 flex flex-col items-center gap-1 py-2 sm:py-3 rounded-xl sm:rounded-2xl transition-all ${activeTab === 'history' ? 'text-blue-500' : 'text-white/20'}`}
            >
              <History className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-widest">History</span>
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

              <div className="bg-gradient-to-r from-blue-500/5 to-purple-500/5 border border-white/5 p-4 sm:p-5 rounded-2xl sm:rounded-[24px] flex justify-between items-center mb-6 sm:mb-8">
                <div>
                  <span className="text-[8px] sm:text-[10px] font-black text-white/30 uppercase tracking-widest block mb-0.5">Est. Total</span>
                  <span className="text-xl sm:text-2xl font-black text-white">
                    ${((selectedService.rate_per_1000_base * (1 + (selectedService.markup_pct / 100)) / 1000) * (orderFormData.quantity || 0)).toFixed(3)}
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
                disabled={isOrdering || (orderFormData.quantity || 0) < selectedService.min_qty || (orderFormData.quantity || 0) > selectedService.max_qty || (user?.balance || 0) < ((selectedService.rate_per_1000_base * (1 + (selectedService.markup_pct / 100)) / 1000) * (orderFormData.quantity || 0))}
                className="w-full py-4 sm:py-6 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-black uppercase tracking-[0.2em] rounded-xl sm:rounded-2xl shadow-xl shadow-blue-600/20 border border-white/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100"
              >
                {isOrdering ? (
                  <div className="flex items-center gap-3">
                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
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
    </div>
  );
}
