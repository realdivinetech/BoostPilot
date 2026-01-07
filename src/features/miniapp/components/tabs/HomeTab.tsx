import React from 'react';
import { Zap, Search, FileText, Wallet, Plus, Bell, X, User as UserIcon, ArrowLeft, Layers } from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import Image from 'next/image';
import { formatPrice } from '../../utils';

interface HomeTabProps {
  theme: 'dark' | 'light';
  user: any;
  loading: boolean;
  orders: any[];
  services: any[];
  promos: any[];
  announcements: any[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  handleTabChange: (tab: string) => void;
  handleAddFunds: () => void;
  setSelectedService: (service: any) => void;
  setOrderFormData: (data: any) => void;
  getPrice: (amount: number, currency?: string) => { amount: number; currency: string };
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
  HomeSkeleton: React.ComponentType<{ theme: 'dark' | 'light' }>;
}

export const HomeTab: React.FC<HomeTabProps> = ({
  theme,
  user,
  loading,
  orders,
  services,
  promos,
  announcements,
  searchQuery,
  setSearchQuery,
  handleTabChange,
  handleAddFunds,
  setSelectedService,
  setOrderFormData,
  getPrice,
  triggerHaptic,
  HomeSkeleton
}) => {
  if (loading) return <HomeSkeleton theme={theme} />;

  return (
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
            className={`px-6 py-3.5 ${theme === 'dark' ? 'bg-white text-blue-600 hover:bg-blue-50' : 'bg-blue-600 text-white hover:bg-blue-700'} rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-xl`}
          >
            Start Boosting
          </button>
          <button 
            onClick={handleAddFunds}
            className={`px-6 py-3.5 ${theme === 'dark' ? 'bg-white/10 text-white border-white/20 hover:bg-white/20' : 'bg-gray-100 text-gray-900 border-gray-200 hover:bg-gray-200'} border rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all active:scale-95`}
          >
            Add Funds
          </button>
        </div>
        </div>
        {/* Decorative Elements */}
        <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/2 w-48 h-48 bg-white/5 rounded-full blur-3xl"></div>
        <Zap className="absolute -right-4 -bottom-4 w-32 h-32 text-white/5 -rotate-12" />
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
            const price = getPrice(user?.spent_balance || 0);
            return formatPrice(price.amount, price.currency, true);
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
                    handleTabChange('new-order');
                    setOrderFormData({ 
                      link: order.link || '', 
                      quantity: order.quantity || 0, 
                      promo_code: '',
                      runs: 0,
                      interval: 0,
                      details: {}
                    });
                    triggerHaptic('selection');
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
                    const price = getPrice(order.charge || 0);
                    return formatPrice(price.amount, price.currency);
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
              <Zap className="w-3 h-3" /> Active Offers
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
                  <Layers className="w-12 h-12" />
                </div>
                <div className="relative z-10 space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge className="bg-blue-600 text-white font-black uppercase text-[8px] tracking-widest px-2 py-1 rounded-lg">
                      {promo.discount_type === 'percent' ? `${promo.value}% OFF` : `${(() => {
                        const price = getPrice(promo.value || 0);
                        return formatPrice(price.amount, price.currency);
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
  );
};