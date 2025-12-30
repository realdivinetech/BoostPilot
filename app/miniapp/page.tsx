'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState, useMemo } from 'react';
import WebApp from '@twa-dev/sdk';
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

export default function MiniAppPage() {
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
        
        // Parallel fetch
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
  }, []);

  const categories = useMemo(() => {
    const cats = new Set(services.map(s => s.category));
    return Array.from(cats).sort();
  }, [services]);

  const filteredServices = useMemo(() => {
    return services.filter(s => {
      const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                           s.category.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = !selectedCategory || s.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [services, searchQuery, selectedCategory]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !user) return;

    setIsOrdering(true);
    try {
      const res = await fetch('/api/miniapp/orders', {
        method: 'POST',
        headers: {
          'x-telegram-init-data': WebApp.initData,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          service_id: selectedService.id,
          link: orderFormData.link,
          quantity: orderFormData.quantity
        })
      });

      const result = await res.json();
      if (res.ok && result.success) {
        WebApp.showAlert('Order placed successfully!');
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
        WebApp.showAlert(result.error || 'Failed to place order');
      }
    } catch (error) {
      WebApp.showAlert('An error occurred');
    } finally {
      setIsOrdering(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center">
        <h1 className="text-xl font-bold mb-2">Access Denied</h1>
        <p className="text-muted-foreground">Please open this app through the BoostPilot Telegram bot.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-white pb-24 relative overflow-x-hidden">
      {/* Background Effects */}
      <div className="fixed inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/20 via-purple-900/20 to-slate-950"></div>
        <div className="absolute inset-0 opacity-[0.15]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '32px 32px' }}></div>
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-500/10 blur-[120px] rounded-full"></div>
      </div>

      {/* Header */}
      <div className="sticky top-0 z-20 bg-black/40 backdrop-blur-md border-b border-white/5 p-4">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-tr from-blue-500 to-purple-500 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
              <ShoppingCart className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-white/60">BOOSTPILOT</h1>
              <p className="text-[10px] text-blue-400 font-medium uppercase tracking-widest">Premium SMM Panel</p>
            </div>
          </div>
          <div className="bg-white/5 border border-white/10 px-4 py-2 rounded-2xl flex items-center gap-2 backdrop-blur-sm">
            <Wallet className="w-4 h-4 text-blue-400" />
            <span className="font-bold text-sm tracking-tight">{user.balance.toFixed(2)} <span className="text-[10px] text-white/40 ml-0.5">{user.currency}</span></span>
          </div>
        </div>

        {activeTab === 'services' && (
          <div className="space-y-4">
            <div className="relative group">
              <div className="absolute inset-0 bg-blue-500/5 rounded-xl blur-md group-focus-within:bg-blue-500/10 transition-colors"></div>
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 group-focus-within:text-blue-400 transition-colors" />
              <input
                type="text"
                placeholder="Search premium services..."
                className="relative w-full pl-11 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:text-white/20"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide no-scrollbar">
              <button
                onClick={() => setSelectedCategory(null)}
                className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${!selectedCategory ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20' : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'}`}
              >
                All Services
              </button>
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${selectedCategory === cat ? 'bg-purple-600 border-purple-400 text-white shadow-lg shadow-purple-600/20' : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'}`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      <main className="relative z-10 p-4">
        {activeTab === 'services' ? (
          <div className="grid gap-4">
            {filteredServices.map(service => (
              <div
                key={service.id}
                onClick={() => {
                  setSelectedService(service);
                  setOrderFormData({ link: '', quantity: service.min_qty });
                }}
                className="group relative bg-white/5 border border-white/10 rounded-2xl p-5 active:scale-[0.98] transition-all hover:bg-white/[0.08] hover:border-white/20"
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-[10px] text-blue-400 font-bold uppercase tracking-wider">
                        {service.category}
                      </span>
                    </div>
                    <h3 className="font-bold text-base leading-tight group-hover:text-blue-400 transition-colors">{service.name}</h3>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-blue-500 group-hover:text-white transition-all">
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
                
                <p className="text-xs text-white/40 line-clamp-2 mb-4 leading-relaxed">
                  {service.description || 'Premium high-quality social media boost service with instant start and high retention.'}
                </p>

                <div className="flex justify-between items-center pt-4 border-t border-white/5">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-white/30 uppercase font-bold tracking-widest">Rate per 1k</span>
                    <span className="text-lg font-black text-white">
                      ${(service.rate_per_1000_base * (1 + (service.markup_pct / 100))).toFixed(3)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-white/30 uppercase font-bold tracking-widest block">Min / Max</span>
                    <span className="text-xs font-bold text-white/60">
                      {service.min_qty.toLocaleString()} — {service.max_qty.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
            {filteredServices.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                  <Search className="w-8 h-8 text-white/20" />
                </div>
                <h3 className="text-lg font-bold">No results found</h3>
                <p className="text-sm text-white/40 max-w-[200px]">Try adjusting your search or filters to find what you need.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xl font-black tracking-tight">ORDER HISTORY</h2>
              <History className="w-5 h-5 text-blue-400" />
            </div>
            <div className="space-y-4">
              {orders.map(order => (
                <div key={order.id} className="bg-white/5 border border-white/10 rounded-2xl p-5 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 blur-3xl -mr-16 -mt-16 group-hover:bg-blue-500/10 transition-colors"></div>
                  <div className="flex justify-between items-start mb-4 relative z-10">
                    <div className="flex-1 pr-4">
                      <h3 className="font-bold text-sm leading-tight mb-1">{order.services?.name || 'Service Order'}</h3>
                      <p className="text-[10px] text-white/40 font-mono truncate">{order.link}</p>
                    </div>
                    <div className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border ${
                      order.status === 'complete' ? 'bg-green-500/10 border-green-500/20 text-green-400' :
                      order.status === 'processing' ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' :
                      'bg-white/5 border-white/10 text-white/40'
                    }`}>
                      {order.status}
                    </div>
                  </div>
                  <div className="flex justify-between items-end relative z-10">
                    <div className="text-[10px] text-white/30 font-bold uppercase tracking-widest">
                      {new Date(order.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-white/30 font-bold uppercase tracking-widest mb-0.5">Total Cost</div>
                      <div className="font-black text-base">${order.cost.toFixed(2)}</div>
                    </div>
                  </div>
                </div>
              ))}
              {orders.length === 0 && (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                    <History className="w-8 h-8 text-white/20" />
                  </div>
                  <h3 className="text-lg font-bold">No orders yet</h3>
                  <p className="text-sm text-white/40 max-w-[200px]">Your premium boost history will appear here once you place an order.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Navigation Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-black/80 backdrop-blur-xl border-t border-white/5 px-8 py-4 pb-8 flex justify-between items-center">
        <button
          onClick={() => setActiveTab('services')}
          className={`flex flex-col items-center gap-1.5 transition-all ${activeTab === 'services' ? 'text-blue-400' : 'text-white/40 hover:text-white/60'}`}
        >
          <div className={`p-2 rounded-xl transition-all ${activeTab === 'services' ? 'bg-blue-500/10 shadow-lg shadow-blue-500/10' : ''}`}>
            <ShoppingCart className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-black uppercase tracking-widest">Services</span>
        </button>
        
        <button
          onClick={() => {
            setActiveTab('services');
            if (services.length > 0) setSelectedService(services[0]);
          }}
          className="absolute left-1/2 -translate-x-1/2 -top-6 w-14 h-14 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center shadow-xl shadow-blue-600/30 active:scale-90 transition-transform border border-white/20"
        >
          <ShoppingCart className="w-7 h-7 text-white" />
          <div className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap bg-blue-600 text-[10px] font-black px-2 py-0.5 rounded-md border border-blue-400 animate-bounce">
            FAST ORDER
          </div>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`flex flex-col items-center gap-1.5 transition-all ${activeTab === 'history' ? 'text-blue-400' : 'text-white/40 hover:text-white/60'}`}
        >
          <div className={`p-2 rounded-xl transition-all ${activeTab === 'history' ? 'bg-blue-500/10 shadow-lg shadow-blue-500/10' : ''}`}>
            <History className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-black uppercase tracking-widest">History</span>
        </button>
      </div>

      {/* Order Modal */}
      {selectedService && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="bg-[#0a0a0a] w-full max-w-md rounded-t-[40px] border-t border-x border-white/10 p-8 shadow-2xl animate-in slide-in-from-bottom duration-300">
            <div className="w-12 h-1.5 bg-white/10 rounded-full mx-auto mb-8"></div>
            
            <div className="flex justify-between items-start mb-8">
              <div className="flex-1">
                <span className="px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-[10px] text-blue-400 font-bold uppercase tracking-wider mb-2 inline-block">
                  {selectedService.category}
                </span>
                <h2 className="text-2xl font-black leading-tight tracking-tight">{selectedService.name}</h2>
              </div>
              <button
                onClick={() => setSelectedService(null)}
                className="p-3 bg-white/5 rounded-2xl hover:bg-white/10 transition-colors border border-white/5"
              >
                <X className="w-5 h-5 text-white/60" />
              </button>
            </div>

            <form onSubmit={handlePlaceOrder} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1">Order Link</label>
                <input
                  required
                  type="url"
                  placeholder="https://social-profile-link.com"
                  className="w-full px-5 py-4 bg-white/5 border border-white/10 rounded-2xl text-sm focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:text-white/10"
                  value={orderFormData.link}
                  onChange={(e) => setOrderFormData({ ...orderFormData, link: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center px-1">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">Quantity</label>
                  <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest">
                    Limit: {selectedService.min_qty.toLocaleString()} - {selectedService.max_qty.toLocaleString()}
                  </span>
                </div>
                <input
                  required
                  type="number"
                  min={selectedService.min_qty}
                  max={selectedService.max_qty}
                  className="w-full px-5 py-4 bg-white/5 border border-white/10 rounded-2xl text-sm focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:text-white/10"
                  value={orderFormData.quantity || ''}
                  onChange={(e) => setOrderFormData({ ...orderFormData, quantity: parseInt(e.target.value) || 0 })}
                />
              </div>

              <div className="bg-gradient-to-r from-blue-500/5 to-purple-500/5 border border-white/5 p-5 rounded-[24px] flex justify-between items-center mb-8">
                <div>
                  <span className="text-[10px] font-black text-white/30 uppercase tracking-widest block mb-0.5">Est. Total</span>
                  <span className="text-2xl font-black text-white">
                    ${((selectedService.rate_per_1000_base * (1 + (selectedService.markup_pct / 100)) / 1000) * (orderFormData.quantity || 0)).toFixed(3)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-black text-white/30 uppercase tracking-widest block mb-0.5">Balance</span>
                  <span className="text-sm font-bold text-blue-400">${user.balance.toFixed(2)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={isOrdering || (user.balance < (selectedService.rate_per_1000_base * (1 + (selectedService.markup_pct / 100)) / 1000) * (orderFormData.quantity || 0))}
                className="w-full py-5 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-[24px] font-black uppercase tracking-widest shadow-xl shadow-blue-600/20 active:scale-[0.98] transition-all disabled:opacity-30 disabled:grayscale disabled:active:scale-100"
              >
                {isOrdering ? 'Processing Order...' : user.balance < (selectedService.rate_per_1000_base * (1 + (selectedService.markup_pct / 100)) / 1000) * (orderFormData.quantity || 0) ? 'Insufficient Balance' : 'Confirm & Boost'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
