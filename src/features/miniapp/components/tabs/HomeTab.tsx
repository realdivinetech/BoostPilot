import React from 'react';
import { 
  Zap, FileText, Wallet, Bell, X, Layers,
  CheckCircle2, Clock, XCircle, RotateCcw, HelpCircle
} from 'lucide-react';
import { cn } from '@/lib/shared/utils';
import { Badge } from "@/components/ui/badge";
import _Image from 'next/image';
import { formatPrice, getDisplayHealth, getOrderDisplayName, isOrderReorderable } from '../../utils';
import { displayName } from '../../utils/display-name';
import { ServiceIcon } from '../ServiceIcon';
import { useModalDismiss } from '@/lib/shared/use-modal-dismiss';

interface HomeTabProps {
  theme: 'dark' | 'light';
  user: any;
  loading: boolean;
  orders: any[];
  totalCompletedOrders: number;
  services: any[];
  promos: any[];
  announcements: any[];
  handleTabChange: (tab: string) => void;
  handleAddFunds: () => void;
  setSelectedService: (service: any) => void;
  setOrderFormData: (data: any) => void;
  getPrice: (amount: number, fromCurrency?: string, includeSpread?: boolean, allowUSDfallback?: boolean, targetCurrencyOverride?: string) => { amount: number; currency: string };
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
  HomeSkeleton: React.ComponentType<{ theme: 'dark' | 'light' }>;
  setShowAnnouncements?: (show: boolean) => void;
}

export const HomeTab: React.FC<HomeTabProps> = ({
  theme,
  user,
  loading,
  orders,
  totalCompletedOrders,
  services,
  promos,
  announcements,
  handleTabChange,
  handleAddFunds,
  setSelectedService,
  setOrderFormData,
  getPrice,
  triggerHaptic,
  HomeSkeleton,
  setShowAnnouncements
}) => {
  const [selectedAnnouncement, setSelectedAnnouncement] = React.useState<any>(null);
  const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = React.useState(false);
  const announcementModalRef = useModalDismiss<HTMLDivElement>(isAnnouncementModalOpen, () => setIsAnnouncementModalOpen(false));

  const sortedOrders = React.useMemo(() => {
    if (!Array.isArray(orders)) return [];
    return [...orders]
      .filter(Boolean)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [orders]);

  const reorderableOrders = React.useMemo(
    () => sortedOrders.filter((order) => isOrderReorderable(order, services)),
    [sortedOrders, services]
  );

  if (loading) return <HomeSkeleton theme={theme} />;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-6 duration-700 ease-out">
      {/* Hero Section - Optimized for Performance & Stability */}
      <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-900 rounded-[2rem] p-8 shadow-2xl shadow-blue-900/20 border border-white/10 group transition-all duration-500 will-change-transform">
        <div className="relative z-10 space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2.5 bg-white/10 backdrop-blur-2xl px-3.5 py-1.5 rounded-full border border-white/20 shadow-inner w-fit">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"></span>
              </span>
              <span className="text-[9px] font-black text-white uppercase tracking-[0.2em] leading-none">System Active</span>
            </div>
            <div className="space-y-1">
              <h2 className="text-3xl sm:text-4xl font-black text-white leading-[1.05] tracking-tight drop-shadow-sm">
                Ignite Your <br/>
                <span className="text-white bg-clip-text bg-gradient-to-r from-blue-200 to-white">Digital Growth</span>
              </h2>
              <p className="text-[10px] font-bold text-blue-100/60 uppercase tracking-[0.2em]">Welcome back, {displayName(user)}</p>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button 
              onClick={() => {
                triggerHaptic('medium');
                handleTabChange('services');
              }}
              className="flex-1 px-6 py-4 bg-white text-blue-700 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all active:scale-95 hover:shadow-2xl hover:shadow-white/20 hover:-translate-y-0.5 will-change-transform"
            >
              Explore Services
            </button>
            <button 
              onClick={() => {
                triggerHaptic('medium');
                handleAddFunds();
              }}
              className="flex-1 px-6 py-4 bg-white/10 text-white border border-white/20 backdrop-blur-md rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all active:scale-95 hover:bg-white/20 hover:-translate-y-0.5 will-change-transform"
            >
              Add Funds
            </button>
          </div>
        </div>
        
        {/* Enhanced Background Elements */}
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-blue-400/20 rounded-full blur-[100px] group-hover:bg-blue-400/30 transition-all duration-1000 will-change-contents"></div>
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-indigo-500/20 rounded-full blur-[100px] group-hover:bg-indigo-500/30 transition-all duration-1000 will-change-contents"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.05),transparent_70%)] pointer-events-none"></div>
        
        <Zap className="absolute -right-4 -bottom-4 w-40 h-40 text-white/5 -rotate-12 transition-all duration-1000 group-hover:scale-110 group-hover:rotate-0 group-hover:text-white/[0.08] will-change-transform" />
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className={`${theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20' : 'bg-white border-gray-200 hover:bg-gray-50 hover:border-gray-300 shadow-sm hover:shadow-md'} p-4 rounded-xl backdrop-blur-md group transition-all border hover:scale-[1.02]`}>
          <div className="flex justify-between items-start mb-2">
            <div className="p-1.5 bg-blue-500/10 rounded-xl group-hover:bg-blue-500 group-hover:text-white transition-all duration-300">
              <FileText className="w-3.5 h-3.5" />
            </div>
            <Badge variant="outline" className="border-blue-500/20 text-blue-400 text-[10px] font-semibold group-hover:border-blue-400 group-hover:text-blue-400">LIFETIME</Badge>
          </div>
          <span className={`text-[8px] font-black ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'} uppercase tracking-widest block mb-0.5 group-hover:text-blue-400/60 transition-colors`}>Completed Orders</span>
          <span className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} group-hover:text-blue-400 transition-colors`}>{totalCompletedOrders || 0}</span>
        </div>
        <div className={`${theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20' : 'bg-white border-gray-200 hover:bg-gray-50 hover:border-gray-300 shadow-sm hover:shadow-md'} p-4 rounded-xl backdrop-blur-md group transition-all border hover:scale-[1.02]`}>
          <div className="flex justify-between items-start mb-2">
            <div className="p-1.5 bg-purple-500/10 rounded-xl group-hover:bg-purple-500 group-hover:text-white transition-all duration-300">
              <Wallet className="w-3.5 h-3.5" />
            </div>
            <Badge variant="outline" className="border-purple-500/20 text-purple-400 text-[10px] font-semibold group-hover:border-purple-400 group-hover:text-purple-400">INVESTED</Badge>
          </div>
          <span className={`text-[8px] font-black ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'} uppercase tracking-widest block mb-0.5 group-hover:text-purple-400/60 transition-colors`}>Total Spent</span>
          <span className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} group-hover:text-purple-400 transition-colors`}>{(() => {
            const amount = user?.total_spent_usd ?? user?.spent_balance ?? 0;
            const price = getPrice(amount, 'USD', false);
            return formatPrice(price.amount, price.currency, true);
          })()}</span>
        </div>
      </div>

      {/* Quick Reorder Shortcut */}
      {reorderableOrders.length > 0 && (
        <div className="space-y-4">
          <div className="flex justify-between items-center px-1">
            <h2 className={`text-[9px] font-black ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'} uppercase tracking-[0.3em] flex items-center gap-2`}>
              <Zap className="w-3 h-3" /> Quick Reorder
            </h2>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 scroll-smooth">
            {reorderableOrders.slice(0, 5).map((order, idx) => {
              const svc = Array.isArray(services) && services.find(s => s && s.id === order.service_id);
              const isDown = svc?.providers?.status === 'down';
              
              return (
                <div 
                  key={order.id || `order-${idx}`} 
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return;
                    e.preventDefault();
                    e.currentTarget.click();
                  }}
                  onClick={() => {
                    if (!order || !svc) return;
                    if (isDown) {
                      triggerHaptic('error');
                      return;
                    }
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
                  }}
                  className={cn(
                    "p-4 rounded-xl transition-all border cursor-pointer group w-[240px] flex-shrink-0 active:scale-[0.98] hover:scale-[1.02]",
                    theme === 'dark' 
                      ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20' 
                      : 'bg-white border-gray-200 hover:bg-gray-50 hover:border-gray-300 shadow-sm hover:shadow-md',
                    isDown && "opacity-40 grayscale cursor-not-allowed bg-black/5"
                  )}
                >
                  <div className="flex justify-between items-start mb-3 gap-2">
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                      theme === 'dark' ? 'bg-white/5 border border-white/10' : 'bg-gray-100 border border-gray-200 shadow-sm'
                    )}>
                      <ServiceIcon 
                        service={order.services} 
                        name={getOrderDisplayName(order)}
                        className="w-6 h-6" 
                      />
                    </div>
                    <Badge className={cn(
                      "uppercase text-[8px] font-black tracking-widest px-2 py-1 rounded-full flex items-center gap-1 shrink-0",
                      (order.status || '').toLowerCase() === 'completed' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                      ['pending', 'processing', 'in_progress', 'inprogress', 'refilling'].includes((order.status || '').toLowerCase()) ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20' :
                      (order.status || '').toLowerCase() === 'partial' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
                      (order.status || '').toLowerCase() === 'awaiting' ? 'bg-purple-500/10 text-purple-500 border border-purple-500/20' :
                      ['canceled', 'cancelled', 'failed', 'error', 'refunded'].includes((order.status || '').toLowerCase()) ? 'bg-red-500/10 text-red-500 border border-red-500/20' :
                      'bg-gray-500/10 text-gray-500 border border-gray-500/20'
                    )}>
                      {(() => {
                        const s = (order.status || '').toLowerCase();
                        if (s === 'completed') return <CheckCircle2 className="w-2.5 h-2.5" />;
                        if (['pending', 'processing', 'in_progress', 'inprogress', 'awaiting', 'refilling'].includes(s)) return <Clock className="w-2.5 h-2.5" />;
                        if (['canceled', 'cancelled', 'failed', 'error', 'refunded'].includes(s)) return <XCircle className="w-2.5 h-2.5" />;
                        if (s === 'partial') return <RotateCcw className="w-2.5 h-2.5" />;
                        return <HelpCircle className="w-2.5 h-2.5" />;
                      })()}
                      <span>{order.status || 'unknown'}</span>
                    </Badge>
                  </div>
                  <h4 className={cn(
                    "text-xs font-black uppercase mb-1.5 flex items-start gap-1.5 line-clamp-3 leading-tight",
                    theme === 'dark' ? 'text-white' : 'text-gray-900',
                    isDown && "opacity-60"
                  )}>
                    {getOrderDisplayName(order)}
                    {isDown ? (
                      <span className="text-[8px] text-red-500 font-bold">(Down)</span>
                    ) : (
                      (() => {
                        if (!svc?.health_status) return null;
                        const health = getDisplayHealth(svc);
                        return (
                          <span className={cn(
                            "w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1",
                            health.color === 'green' ? 'bg-green-500 shadow-[0_0_4px_rgba(34,197,94,0.4)]' :
                            health.color === 'amber' ? 'bg-amber-500 shadow-[0_0_4px_rgba(245,158,11,0.4)]' :
                            health.color === 'blue' ? 'bg-blue-500 shadow-[0_0_4px_rgba(59,130,246,0.4)]' :
                            'bg-red-500 shadow-[0_0_4px_rgba(239,68,68,0.4)]'
                          )} />
                        );
                      })()
                    )}
                  </h4>
                  <p className={`text-[9px] ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'} font-bold mb-3 break-all line-clamp-1 opacity-60`}>{order.link || 'No link'}</p>
                  <div className={`flex items-center justify-between pt-3 border-t ${theme === 'dark' ? 'border-white/5' : 'border-gray-100'}`}>
                    <span className={`text-[9px] font-black ${theme === 'dark' ? 'text-white/80' : 'text-gray-500'}`}>{(order.quantity || 0).toLocaleString()} units</span>
                    <span className={cn(
                      "text-[10px] font-black",
                      theme === 'dark' ? 'text-blue-400' : 'text-blue-600',
                      isDown && "text-gray-400"
                    )}>{(() => {
                      const price = getPrice(order.charge || 0, order.currency || 'USD', true);
                      return formatPrice(price.amount, price.currency);
                    })()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Promo Codes Section */}
      {Array.isArray(promos) && promos.filter(Boolean).length > 0 && (
        <div className="space-y-4">
          <div className="flex justify-between items-center px-1">
            <h2 className={`text-[10px] font-black uppercase tracking-[0.3em] flex items-center gap-2 ${
              theme === 'dark' ? 'text-white/60' : 'text-gray-400'
            }`}>
              <Zap className="w-3 h-3" /> Active Offers
            </h2>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4">
            {promos.filter(Boolean).map((promo, idx) => (
              <div key={promo.code || `promo-${idx}`} className={`flex-shrink-0 w-64 border rounded-xl p-5 relative overflow-hidden group ${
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
                    <Badge className="bg-blue-600 text-white font-black uppercase text-[8px] tracking-widest px-2 py-1 rounded-xl">
                      {promo.type === 'percent' ? `${promo.discount_value}% OFF` : `${(() => {
                        const price = getPrice(promo.discount_value || 0, 'USD', true);
                        return formatPrice(price.amount, price.currency);
                      })()} OFF`}
                    </Badge>
                    <span className={`text-[8px] font-black uppercase tracking-widest ${
                      theme === 'dark' ? 'text-white/60' : 'text-gray-400'
                    }`}>Ends {promo.expires_at ? new Date(promo.expires_at).toLocaleDateString() : 'Never'}</span>
                  </div>
                  <div className="space-y-1">
                    <h3 className={`text-sm font-black uppercase tracking-tight ${
                      theme === 'dark' ? 'text-white' : 'text-gray-900'
                    }`}>Code: {promo.code || 'N/A'}</h3>
                    <p className={`text-[10px] font-bold uppercase tracking-widest ${
                      theme === 'dark' ? 'text-white/70' : 'text-gray-400'
                    }`}>Apply at checkout</p>
                  </div>
                  <button 
                    onClick={() => {
                      if (!promo.code) return;
                      setOrderFormData((prev: any) => ({ ...prev, promo_code: promo.code }));
                      handleTabChange('services');
                      triggerHaptic('success');
                    }}
                    className={`w-full py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 border ${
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
              theme === 'dark' ? 'text-white/60' : 'text-gray-400'
            }`}>
              <Bell className="w-3 h-3" /> Latest Updates
            </h2>
            <button 
              onClick={() => {
                triggerHaptic('light');
                handleTabChange('account');
                if (setShowAnnouncements) {
                  setShowAnnouncements(true);
                }
              }}
              className="text-[10px] font-black text-blue-400 uppercase tracking-widest"
            >
              View All
            </button>
          </div>
          <div className="grid gap-3">
            {announcements.filter(ann => ann && ann.is_active !== false).slice(0, 3).map((ann, idx) => (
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
                className={`p-4 rounded-xl border cursor-pointer transition-all active:scale-[0.98] hover:scale-[1.01] ${
                  ann.type === 'promotion' ? 'bg-blue-600/10 border-blue-500/20 hover:bg-blue-600/20' : 
                  ann.type === 'warning' ? 'bg-amber-500/10 border-amber-500/20 hover:bg-amber-500/20' :
                  theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/10' : 'bg-white border-gray-100 shadow-sm hover:shadow-md'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <div className={`w-1.5 h-1.5 rounded-full ${
                    ann.type === 'promotion' ? 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]' : 
                    ann.type === 'warning' ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]' :
                    theme === 'dark' ? 'bg-white/40' : 'bg-blue-500/40'
                  }`} />
                  <h3 className={`text-xs font-black uppercase tracking-tight ${
                    theme === 'dark' ? 'text-white' : 'text-gray-900'
                  }`}>{ann.title || 'No Title'}</h3>
                </div>
                <p className={`text-[10px] leading-relaxed ${
                  theme === 'dark' ? 'text-white/80' : 'text-gray-500'
                }`}>{ann.content || 'No Content'}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Orders Shortcut */}
      {sortedOrders.length > 0 && (
        <div className="space-y-4">
          <div className="flex justify-between items-center px-1">
            <h2 className={`text-[10px] font-black ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'} uppercase tracking-[0.3em]`}>Recent Orders</h2>
            <button onClick={() => handleTabChange('orders')} className="text-[10px] font-black text-blue-400 uppercase tracking-widest">View All</button>
          </div>
          <div className="space-y-3">
            {sortedOrders.slice(0, 5).map((order, idx) => (
              <div key={order.id || `order-${idx}`} className={`${theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-sm'} p-4 rounded-xl flex items-center justify-between border gap-3`}>
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    theme === 'dark' ? 'bg-white/5 border border-white/10' : 'bg-gray-100 border border-gray-200'
                  }`}>
                    <ServiceIcon 
                      service={order.services} 
                      name={getOrderDisplayName(order)}
                      className="w-6 h-6" 
                    />
                  </div>
                  <div className="space-y-0.5 overflow-hidden">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <h4 className={`text-[11px] font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'} uppercase`}>{getOrderDisplayName(order)}</h4>
                      {(() => {
                        const svc = Array.isArray(services) && services.find(s => s && s.id === order.service_id);
                        if (!svc?.health_status) return null;
                        const health = getDisplayHealth(svc);
                        return (
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <span className={`w-1 h-1 rounded-full ${
                              health.color === 'green' ? 'bg-green-500 shadow-[0_0_4px_rgba(34,197,94,0.4)]' :
                              health.color === 'amber' ? 'bg-amber-500 shadow-[0_0_4px_rgba(245,158,11,0.4)]' :
                              health.color === 'blue' ? 'bg-blue-500 shadow-[0_0_4px_rgba(59,130,246,0.4)]' :
                              'bg-red-500 shadow-[0_0_4px_rgba(239,68,68,0.4)]'
                            }`} />
                          </div>
                        );
                      })()}
                    </div>
                    <span className={`text-[9px] font-bold ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'} uppercase block`}>{order.created_at ? new Date(order.created_at).toLocaleDateString() : 'Unknown date'}</span>
                  </div>
                </div>
                <Badge className={`uppercase text-[8px] font-black tracking-widest px-2 py-0.5 rounded-full shrink-0 flex items-center gap-1 ${
                  (() => {
                    const status = (order.status || '').toLowerCase();
                    if (status === 'completed') return 'bg-green-500/10 text-green-500 border border-green-500/20';
                    if (['pending', 'processing', 'in_progress', 'inprogress', 'refilling'].includes(status)) return 'bg-blue-500/10 text-blue-500 border border-blue-500/20';
                    if (status === 'partial') return 'bg-amber-500/10 text-amber-500 border border-amber-500/20';
                    if (status === 'awaiting') return 'bg-purple-500/10 text-purple-500 border border-purple-500/20';
                    return 'bg-red-500/10 text-red-500 border border-red-500/20';
                  })()
                }`}>
                  {(() => {
                    const s = (order.status || '').toLowerCase();
                    if (s === 'completed') return <CheckCircle2 className="w-2.5 h-2.5" />;
                    if (['pending', 'processing', 'in_progress', 'inprogress', 'awaiting', 'refilling'].includes(s)) return <Clock className="w-2.5 h-2.5" />;
                    if (['canceled', 'cancelled', 'failed', 'error', 'refunded'].includes(s)) return <XCircle className="w-2.5 h-2.5" />;
                    if (s === 'partial') return <RotateCcw className="w-2.5 h-2.5" />;
                    return <HelpCircle className="w-2.5 h-2.5" />;
                  })()}
                  {order.status || 'Unknown'}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Announcement Detail Modal */}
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

              {selectedAnnouncement.created_at && (
                <div className={`pt-4 border-t flex justify-between items-center ${
                  theme === 'dark' ? 'border-white/5' : 'border-gray-100'
                }`}>
                  <span className={`text-[9px] font-black uppercase tracking-widest ${
                    theme === 'dark' ? 'text-white/30' : 'text-gray-400'
                  }`}>
                    Posted {new Date(selectedAnnouncement.created_at).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </span>
                  <button 
                    onClick={() => setIsAnnouncementModalOpen(false)}
                    className="px-6 py-3 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all shadow-lg shadow-blue-600/20"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
