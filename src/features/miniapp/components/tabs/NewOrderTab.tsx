import React from 'react';
import { Badge } from '@/components/ui/badge';
import { ServiceIcon } from '../ServiceIcon';
import { 
  Search, 
  Copy, 
  X, 
  Plus,
  ChevronDown, 
  ShieldCheck, 
  Loader2, 
  AlertCircle,
  RefreshCcw,
  Clock,
  Zap,
  ArrowLeft,
  Info
} from 'lucide-react';
import Image from 'next/image';
import { getPlatformIcon, getServiceIcon, getEffectiveMarkup, formatPrice } from '../../utils';

interface NewOrderTabProps {
  theme: 'dark' | 'light';
  loading: boolean;
  dbPlatforms: any[];
  selectedPlatformId: number | null;
  setSelectedPlatformId: (id: number | null) => void;
  selectedCategory: string | null;
  setSelectedCategory: (cat: string | null) => void;
  isPlatformCollapsed: boolean;
  setIsPlatformCollapsed: (collapsed: boolean) => void;
  selectedService: any;
  setSelectedService: (service: any) => void;
  services: any[];
  sortedServices: any[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  showDescription: boolean;
  setShowDescription: (show: boolean) => void;
  orderFormData: any;
  setOrderFormData: (data: any) => void;
  validationError: string | null;
  handlePlaceOrder: (e?: React.FormEvent) => void;
  canPlaceOrder: boolean;
  isOrdering: boolean;
  user: any;
  getPrice: (amount: number, currency?: string) => { amount: number; currency: string };
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
  ServicesSkeleton: React.ComponentType<{ theme: 'dark' | 'light' }>;
  handleApplyPromo: () => void;
  appliedPromo: any;
  isValidatingPromo: boolean;
  setAppliedPromo: (promo: any) => void;
}

export const NewOrderTab: React.FC<NewOrderTabProps> = ({
  theme,
  loading,
  dbPlatforms,
  selectedPlatformId,
  setSelectedPlatformId,
  selectedCategory,
  setSelectedCategory,
  isPlatformCollapsed,
  setIsPlatformCollapsed,
  selectedService,
  setSelectedService,
  services,
  sortedServices,
  searchQuery,
  setSearchQuery,
  showDescription,
  setShowDescription,
  orderFormData,
  setOrderFormData,
  validationError,
  handlePlaceOrder,
  canPlaceOrder,
  isOrdering,
  user,
  getPrice,
  triggerHaptic,
  ServicesSkeleton,
  handleApplyPromo,
  appliedPromo,
  isValidatingPromo,
  setAppliedPromo
}) => {
  const [openDropdown, setOpenDropdown] = React.useState<'platform' | 'category' | 'service' | null>(null);

  React.useEffect(() => {
    const handleClickOutside = () => setOpenDropdown(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const toggleDropdown = (dropdown: 'platform' | 'category' | 'service', e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenDropdown(prev => prev === dropdown ? null : dropdown);
    triggerHaptic('light');
  };

  const renderDynamicFields = () => {
    if (!selectedService) return null;

    const type = selectedService.type || 'default';
    const fields: React.ReactNode[] = [];

    // Link field is almost always required
    fields.push(
      <div key="link" className="space-y-3 group animate-in slide-in-from-top-2 duration-300">
        <div className="flex justify-between px-1">
          <div className="flex items-center gap-2">
            <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
              <Search className="w-3 h-3" />
            </div>
            <label className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
              theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
            }`}>{selectedService.field_labels?.link || 'Target Link'}</label>
          </div>
          {selectedService.field_descriptions?.link && (
            <span className="text-[9px] font-bold text-blue-500/60 uppercase tracking-widest">{selectedService.field_descriptions.link}</span>
          )}
        </div>
        <div className="relative">
          <input 
            type="text"
            placeholder="https://..."
            value={orderFormData.link}
            onChange={(e) => setOrderFormData((prev: any) => ({ ...prev, link: e.target.value }))}
            className={`w-full px-6 py-4 rounded-2xl text-[14px] font-black focus:outline-none transition-all border-2 ${
              theme === 'dark' 
                ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10 focus:border-blue-500/50 focus:bg-white/[0.08]' 
                : 'bg-white border-gray-100 text-gray-900 shadow-sm focus:border-blue-500/50 focus:bg-gray-50/30'
            }`}
          />
        </div>
      </div>
    );

    // Dynamic fields from service (if any)
    if (selectedService.fields) {
      selectedService.fields.forEach((field: any) => {
        if (field.key === 'link' || field.key === 'quantity' || field.key === 'comments') return;
        
        fields.push(
          <div key={field.key} className="space-y-3 group">
            <div className="flex justify-between px-1">
              <label className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
                theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
              }`}>{field.label}</label>
              {selectedService.field_descriptions?.[field.key] && (
                <span className="text-[9px] font-bold text-blue-500/60 uppercase tracking-widest">{selectedService.field_descriptions[field.key]}</span>
              )}
            </div>
            <div className="relative">
              <input 
                type={field.type === 'number' ? 'number' : 'text'}
                placeholder={field.placeholder || ''}
                value={orderFormData.details?.[field.key] ?? ''}
                onChange={(e) => setOrderFormData((prev: any) => ({ 
                  ...prev, 
                  details: { ...prev.details, [field.key]: field.type === 'number' ? (e.target.value === '' ? '' : parseInt(e.target.value) || 0) : e.target.value }
                }))}
                className={`w-full px-6 py-4 rounded-2xl text-[15px] font-black focus:outline-none focus:ring-4 focus:ring-blue-500/10 transition-all border-2 ${
                  theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10 focus:border-blue-500/50' 
                    : 'bg-white border-gray-100 text-gray-900 shadow-sm focus:border-blue-500/50'
                }`}
              />
            </div>
          </div>
        );
      });
    }

    // Quantity field (not for custom_comments)
    if (type !== 'custom_comments' && type !== 'comments' && type !== 'package') {
      fields.push(
        <div key="quantity" className="space-y-3 group animate-in slide-in-from-top-2 duration-300">
          <div className="flex justify-between px-1">
            <div className="flex items-center gap-2">
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                <Zap className="w-3 h-3" />
              </div>
              <label className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
                theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
              }`}>{selectedService.field_labels?.quantity || 'Quantity'}</label>
            </div>
            <div className="flex flex-col items-end">
              <span className={`text-[9px] font-black uppercase tracking-widest ${
                theme === 'dark' ? 'text-blue-400/60' : 'text-blue-500/60'
              }`}>
                Min: {selectedService.min_qty.toLocaleString()} / Max: {selectedService.max_qty.toLocaleString()}
              </span>
            </div>
          </div>
          <div className="relative">
            <input 
              type="number"
              placeholder={`${selectedService.min_qty}+`}
              value={orderFormData.quantity ?? ''}
              onChange={(e) => setOrderFormData((prev: any) => ({ ...prev, quantity: e.target.value === '' ? '' : parseInt(e.target.value) || 0 }))}
              className={`w-full px-6 py-4 rounded-2xl text-[14px] font-black focus:outline-none transition-all border-2 ${
                theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10 focus:border-blue-500/50 focus:bg-white/[0.08]' 
                  : 'bg-white border-gray-100 text-gray-900 shadow-sm focus:border-blue-500/50 focus:bg-gray-50/30'
              }`}
            />
          </div>
        </div>
      );
    }

    // Custom Comments
    if (type === 'custom_comments' || type === 'comments') {
      fields.push(
        <div key="comments" className="space-y-3 group animate-in slide-in-from-top-2 duration-300">
          <div className="flex justify-between px-1">
            <div className="flex items-center gap-2">
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                <Copy className="w-3 h-3" />
              </div>
              <label className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
                theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
              }`}>Comments (One per line)</label>
            </div>
            <span className="text-[9px] font-black text-blue-500 uppercase tracking-widest">
              {orderFormData.details?.comments?.split('\n').filter((c: string) => c.trim().length > 0).length || 0} Comments
            </span>
          </div>
          <div className="relative">
            <textarea 
              rows={5}
              placeholder="Write your comments here..."
              value={orderFormData.details?.comments || ''}
              onChange={(e) => setOrderFormData((prev: any) => ({ 
                ...prev, 
                details: { ...prev.details, comments: e.target.value }
              }))}
              className={`w-full px-6 py-4 rounded-2xl text-[14px] font-black focus:outline-none transition-all border-2 resize-none ${
                theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10 focus:border-blue-500/50 focus:bg-white/[0.08]' 
                  : 'bg-white border-gray-100 text-gray-900 shadow-sm focus:border-blue-500/50 focus:bg-gray-50/30'
              }`}
            />
          </div>
        </div>
      );
    }

    // Subscription fields
    if (type === 'subscription') {
      fields.push(
        <div key="subscription-meta" className="grid grid-cols-2 gap-4 animate-in slide-in-from-top-2 duration-300">
          <div className="space-y-3 group">
            <div className="flex items-center gap-2 px-1">
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                <Zap className="w-3 h-3" />
              </div>
              <label className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
                theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
              }`}>Posts Count</label>
            </div>
            <div className="relative">
              <input 
                type="number"
                placeholder="e.g. 10"
                value={orderFormData.details?.posts ?? ''}
                onChange={(e) => setOrderFormData((prev: any) => ({ 
                  ...prev, 
                  details: { ...prev.details, posts: e.target.value === '' ? '' : parseInt(e.target.value) || 0 }
                }))}
                className={`w-full px-6 py-4 rounded-2xl text-[14px] font-black focus:outline-none transition-all border-2 ${
                  theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10 focus:border-blue-500/50 focus:bg-white/[0.08]' 
                    : 'bg-white border-gray-100 text-gray-900 shadow-sm focus:border-blue-500/50 focus:bg-gray-50/30'
                }`}
              />
            </div>
          </div>
          <div className="space-y-3 group">
            <div className="flex items-center gap-2 px-1">
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                <Clock className="w-3 h-3" />
              </div>
              <label className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
                theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
              }`}>Delay (Mins)</label>
            </div>
            <div className="relative">
              <select 
                value={orderFormData.details?.delay || 0}
                onChange={(e) => setOrderFormData((prev: any) => ({ 
                  ...prev, 
                  details: { ...prev.details, delay: parseInt(e.target.value) || 0 }
                }))}
                className={`w-full px-6 py-4 rounded-2xl text-[14px] font-black focus:outline-none transition-all border-2 appearance-none ${
                  theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white focus:border-blue-500/50 focus:bg-white/[0.08]' 
                    : 'bg-white border-gray-100 text-gray-900 shadow-sm focus:border-blue-500/50 focus:bg-gray-50/30'
                }`}
              >
                <option value={0}>No Delay</option>
                <option value={5}>5 Mins</option>
                <option value={10}>10 Mins</option>
                <option value={30}>30 Mins</option>
                <option value={60}>1 Hour</option>
              </select>
              <div className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none">
                <ChevronDown className="w-4 h-4 opacity-40" />
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Drip-feed option (if supported)
    if (selectedService.has_drip) {
      fields.push(
        <div key="drip-feed" className={`p-6 rounded-[2.5rem] border-2 transition-all duration-500 ${
          orderFormData.runs > 0 
            ? (theme === 'dark' ? 'bg-blue-500/10 border-blue-500/30 ring-4 ring-blue-500/5' : 'bg-blue-50/50 border-blue-200 shadow-xl shadow-blue-500/5 ring-4 ring-blue-500/5') 
            : (theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50/50 border-gray-100')
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 ${
                orderFormData.runs > 0 
                  ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/40 rotate-12' 
                  : (theme === 'dark' ? 'bg-white/5 text-white/20' : 'bg-white text-gray-300 shadow-sm')
              }`}>
                <RefreshCcw className={`w-6 h-6 ${orderFormData.runs > 0 ? 'animate-spin-slow' : ''}`} />
              </div>
              <div>
                <span className={`text-[13px] font-black uppercase tracking-[0.2em] block mb-0.5 ${
                  orderFormData.runs > 0 ? 'text-blue-500' : (theme === 'dark' ? 'text-white/40' : 'text-gray-500')
                }`}>Drip-Feed</span>
                <span className={`text-[9px] font-bold uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                }`}>Automated Delivery</span>
              </div>
            </div>
            <button 
              onClick={() => {
                setOrderFormData((prev: any) => ({ 
                  ...prev, 
                  runs: prev.runs > 0 ? 0 : 2,
                  interval: prev.runs > 0 ? 0 : 30
                }));
                triggerHaptic('selection');
              }}
              className={`w-14 h-7 rounded-full relative transition-all duration-500 p-1 ${
                orderFormData.runs > 0 
                  ? 'bg-blue-500 shadow-lg shadow-blue-500/30' 
                  : (theme === 'dark' ? 'bg-white/10' : 'bg-gray-200')
              }`}
            >
              <div className={`w-5 h-5 rounded-full bg-white transition-all duration-500 shadow-md ${
                orderFormData.runs > 0 ? 'translate-x-7' : 'translate-x-0'
              }`} />
            </button>
          </div>
          
          {orderFormData.runs > 0 && (
            <div className="mt-8 space-y-6 animate-in slide-in-from-top-4 fade-in duration-500">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-3 group">
                  <div className="flex items-center gap-2 px-1">
                    <Zap className={`w-3.5 h-3.5 ${theme === 'dark' ? 'text-blue-400' : 'text-blue-500'}`} />
                    <label className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
                      theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
                    }`}>Runs Count</label>
                  </div>
                  <div className="relative">
                    <input 
                      type="number"
                      min="2"
                      placeholder="Min 2"
                      value={orderFormData.runs ?? ''}
                      onChange={(e) => setOrderFormData((prev: any) => ({ ...prev, runs: e.target.value === '' ? '' : parseInt(e.target.value) || 0 }))}
                      className={`w-full px-6 py-4 rounded-2xl text-[15px] font-black focus:outline-none focus:ring-4 focus:ring-blue-500/10 transition-all border-2 ${
                        theme === 'dark' 
                          ? 'bg-white/5 border-white/5 text-white focus:border-blue-500/50' 
                          : 'bg-white border-blue-100 text-gray-900 shadow-sm focus:border-blue-500/50'
                      }`}
                    />
                  </div>
                </div>
                <div className="space-y-3 group">
                  <div className="flex items-center gap-2 px-1">
                    <Clock className={`w-3.5 h-3.5 ${theme === 'dark' ? 'text-blue-400' : 'text-blue-500'}`} />
                    <label className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
                      theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
                    }`}>Interval <span className="text-[8px] opacity-50">(Min)</span></label>
                  </div>
                  <div className="relative">
                    <input 
                      type="number"
                      min="1"
                      placeholder="Min 1"
                      value={orderFormData.interval ?? ''}
                      onChange={(e) => setOrderFormData((prev: any) => ({ ...prev, interval: e.target.value === '' ? '' : parseInt(e.target.value) || 0 }))}
                      className={`w-full px-6 py-4 rounded-2xl text-[15px] font-black focus:outline-none focus:ring-4 focus:ring-blue-500/10 transition-all border-2 ${
                        theme === 'dark' 
                          ? 'bg-white/5 border-white/5 text-white focus:border-blue-500/50' 
                          : 'bg-white border-blue-100 text-gray-900 shadow-sm focus:border-blue-500/50'
                      }`}
                    />
                  </div>
                </div>
              </div>

              <div className={`p-5 rounded-3xl flex items-start gap-4 transition-all duration-500 ${
                theme === 'dark' 
                  ? 'bg-blue-500/10 border-2 border-blue-500/20 text-blue-400' 
                  : 'bg-blue-50 border-2 border-blue-100 text-blue-700'
              }`}>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  theme === 'dark' ? 'bg-blue-500/20' : 'bg-white'
                }`}>
                  <AlertCircle className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <p className="text-[11px] font-black uppercase tracking-widest flex items-center gap-2">
                    Delivery Preview
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                  </p>
                  <p className="text-[10px] font-bold opacity-80 leading-relaxed">
                    Total of <span className="text-blue-500 font-black underline decoration-2 underline-offset-4">{(orderFormData.runs * (orderFormData.quantity || 0)).toLocaleString()}</span> will be delivered over <span className="text-blue-500 font-black">{(orderFormData.runs * (orderFormData.interval || 0))} minutes</span>.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    // Promo Code Field
    fields.push(
      <div key="promo-code" className="space-y-3 group">
        <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 transition-colors ${
          theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
        }`}>
          <Zap className="w-3.5 h-3.5 inline-block mr-1" /> Promo Code
        </label>
        <div className="relative">
          <input
            type="text"
            placeholder="OPTIONAL"
            className={`w-full px-6 py-4 rounded-2xl text-sm font-black focus:outline-none focus:ring-4 focus:ring-blue-500/10 transition-all uppercase border-2 ${
              theme === 'dark' 
                ? 'bg-white/5 border-white/5 text-white placeholder:text-white/5 focus:border-blue-500/50' 
                : 'bg-white border-gray-100 text-gray-900 placeholder:text-gray-200 shadow-sm focus:border-blue-500/50'
            }`}
            value={orderFormData.promo_code || ''}
            onChange={(e) => {
              setOrderFormData({ ...orderFormData, promo_code: e.target.value.toUpperCase() });
              if (appliedPromo) setAppliedPromo(null);
            }}
          />
          {orderFormData.promo_code && !appliedPromo && (
            <button
              onClick={handleApplyPromo}
              disabled={isValidatingPromo}
              className={`absolute right-2 top-1/2 -translate-y-1/2 px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                isValidatingPromo 
                  ? 'opacity-50 cursor-not-allowed' 
                  : 'hover:scale-105 active:scale-95'
              } ${
                theme === 'dark' ? 'bg-blue-500 text-white' : 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
              }`}
            >
              {isValidatingPromo ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Apply'}
            </button>
          )}
          {appliedPromo && appliedPromo.code === orderFormData.promo_code && (
            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2 animate-in fade-in zoom-in duration-300">
              <span className="text-[10px] font-black text-green-500 uppercase tracking-widest">Applied</span>
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(34,197,94,0.5)]" />
            </div>
          )}
        </div>
      </div>
    );

    return fields;
  };

  const calculatedCost = (() => {
    if (!selectedService) return 0;
    const rate = selectedService.rate_per_1000_base * (1 + (getEffectiveMarkup(selectedService) / 100));
    const qty = (selectedService.type || '').toLowerCase().includes('comments') 
      ? (orderFormData.details?.comments?.split('\n').filter((c: string) => c.trim()).length || 0)
      : (orderFormData.quantity || 0);
    const baseCost = (rate / 1000) * qty;
    let total = orderFormData.runs > 0 ? baseCost * orderFormData.runs : baseCost;

    // Apply promo discount
    if (appliedPromo) {
      if (appliedPromo.discount_type === 'percent') {
        total = total * (1 - (appliedPromo.value / 100));
      } else {
        total = Math.max(0, total - appliedPromo.value);
      }
    }

    return total;
  })();

  if (loading) {
    return <ServicesSkeleton theme={theme} />;
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-24">
      {/* Platform Selector Grid - Modern 2 Column Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-3">
            <div className={`w-1 h-4 rounded-full ${theme === 'dark' ? 'bg-blue-500' : 'bg-blue-600'}`} />
            <label className={`text-[10px] font-black uppercase tracking-[0.3em] ${
              theme === 'dark' ? 'text-white/40' : 'text-gray-400'
            }`}>Platforms</label>
          </div>
          {selectedPlatformId && (
            <button 
              onClick={() => {
                setSelectedPlatformId(null);
                setSelectedCategory('Favorites');
                setSelectedService(null);
                triggerHaptic('light');
              }}
              className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 ${
                theme === 'dark' ? 'bg-blue-500/10 text-blue-400 hover:bg-blue-500/20' : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
              }`}
            >
              Clear Filter
            </button>
          )}
        </div>
        
        <div className="grid grid-cols-2 gap-3">
          {/* All Services / Favorites */}
          <button
            onClick={() => {
              setSelectedPlatformId(null);
              setSelectedCategory('Favorites');
              setSelectedService(null);
              triggerHaptic('selection');
            }}
            className={`flex items-center gap-3 px-4 py-3 rounded-2xl border-2 transition-all active:scale-[0.98] ${
              !selectedPlatformId 
                ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20' 
                : theme === 'dark' ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10 hover:border-white/10' : 'bg-white border-gray-100 text-gray-500 hover:bg-gray-50 hover:border-gray-200 shadow-sm'
            }`}
          >
            <ServiceIcon 
              icon="🌐" 
              size="sm" 
              theme={!selectedPlatformId ? 'light' : theme}
              className={!selectedPlatformId ? 'bg-white/20' : ''}
            />
            <span className="text-[10px] font-black uppercase tracking-widest">All</span>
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
              className={`flex items-center gap-3 px-4 py-3 rounded-2xl border-2 transition-all active:scale-[0.98] relative overflow-hidden group ${
                selectedPlatformId === platform.id 
                  ? 'bg-blue-600 border-blue-500 text-white shadow-[0_10px_25px_-5px_rgba(37,99,235,0.4)] z-10' 
                  : theme === 'dark' ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10 hover:border-white/10' : 'bg-white border-gray-100 text-gray-500 hover:bg-gray-50 hover:border-gray-200 shadow-sm'
              }`}
            >
              <ServiceIcon 
                icon={platform.icon || getPlatformIcon(platform.name)} 
                name={platform.name}
                size="sm"
                theme={selectedPlatformId === platform.id ? 'light' : theme}
                className={selectedPlatformId === platform.id ? 'bg-white/20' : ''}
              />
              <span className="text-[10px] font-black uppercase tracking-widest truncate">{platform.name}</span>
              {selectedPlatformId === platform.id && (
                <div className="absolute -right-2 -bottom-2 w-8 h-8 bg-white/10 rounded-full blur-xl" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Search Section - Now below platforms */}
      <div className={`sticky top-16 z-30 -mx-4 px-4 sm:mx-0 sm:px-0 py-2 ${theme === 'dark' ? 'bg-[#050505]/80' : 'bg-[#F8FAFC]/80'} backdrop-blur-xl transition-all duration-300`}>
        <div className="relative group">
          <div className={`absolute inset-0 rounded-[2.5rem] transition-all duration-500 group-focus-within:ring-8 ${
            theme === 'dark' ? 'group-focus-within:ring-blue-500/5' : 'group-focus-within:ring-blue-500/5'
          }`} />
          <Search className={`absolute left-6 top-1/2 -translate-y-1/2 w-4 h-4 transition-all duration-500 ${
            theme === 'dark' ? 'text-white/20 group-focus-within:text-blue-500 group-focus-within:scale-110' : 'text-gray-400 group-focus-within:text-blue-600 group-focus-within:scale-110'
          }`} />
          <input 
            type="text"
            placeholder="QUICK FIND SERVICE..."
            className={`w-full text-[10px] font-black uppercase tracking-[0.25em] rounded-[2rem] py-4 pl-14 pr-12 focus:outline-none transition-all border-2 relative z-10 ${
              theme === 'dark' 
                ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10 focus:border-blue-500/50' 
                : 'bg-white border-gray-100 text-gray-900 shadow-xl shadow-blue-500/[0.05] placeholder:text-gray-400 focus:border-blue-500/50'
            }`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button 
              onClick={() => {
                setSearchQuery('');
                triggerHaptic('light');
              }}
              className={`absolute right-6 top-1/2 -translate-y-1/2 p-2 rounded-full transition-all z-20 ${
                theme === 'dark' ? 'hover:bg-white/10 text-white/40' : 'hover:bg-gray-100 text-gray-400'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Search Results Dropdown */}
          {searchQuery.length >= 2 && (
            <div className={`absolute top-full left-0 right-0 mt-4 rounded-[2.5rem] border-2 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-300 z-50 ${
              theme === 'dark' ? 'bg-[#111] border-white/10 shadow-blue-500/20' : 'bg-white border-gray-100 shadow-blue-600/10'
            }`}>
              <div className="max-h-[350px] overflow-y-auto no-scrollbar py-3">
                {sortedServices
                  .filter(s => 
                    s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                    s.id.toString().includes(searchQuery)
                  )
                  .slice(0, 10)
                  .map(service => (
                    <button
                      key={service.id}
                      onClick={() => {
                        setSelectedService(service);
                        setSearchQuery('');
                        triggerHaptic('selection');
                      }}
                      className={`w-full flex items-center gap-5 px-6 py-5 transition-all relative group/item ${
                        theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-gray-50'
                      }`}
                    >
                      <ServiceIcon 
                        icon={getServiceIcon(service)} 
                        name={service.name}
                        size="md"
                        theme={theme}
                      />
                      <div className="flex-1 text-left min-w-0">
                        <p className={`text-[12px] font-black uppercase tracking-wider truncate mb-1 ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}>{service.name}</p>
                        <div className="flex items-center gap-2">
                          <span className={`text-[9px] font-black uppercase tracking-[0.1em] px-1.5 py-0.5 rounded-md ${theme === 'dark' ? 'bg-white/5 text-white/20' : 'bg-gray-100 text-gray-400'}`}>ID: {service.id}</span>
                          <span className={`text-[9px] font-black uppercase tracking-[0.1em] ${theme === 'dark' ? 'text-blue-400/60' : 'text-blue-600/60'}`}>
                            {formatPrice(getPrice(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100))).amount, getPrice(0).currency)} / 1K
                          </span>
                        </div>
                      </div>
                      <div className={`opacity-0 group-hover/item:opacity-100 transition-all duration-300 transform translate-x-2 group-hover/item:translate-x-0 ${
                        theme === 'dark' ? 'text-blue-500' : 'text-blue-600'
                      }`}>
                        <Plus className="w-5 h-5" />
                      </div>
                    </button>
                  ))}
                {sortedServices.filter(s => 
                  s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                  s.id.toString().includes(searchQuery)
                ).length === 0 && (
                  <div className="px-8 py-12 text-center space-y-3">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${theme === 'dark' ? 'bg-white/5 text-white/10' : 'bg-gray-50 text-gray-200'}`}>
                      <Search className="w-8 h-8" />
                    </div>
                    <p className={`text-[11px] font-black uppercase tracking-[0.2em] ${
                      theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                    }`}>No services found</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Selectors Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Category Selector */}
        <div className="space-y-4">
          <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 ${
            theme === 'dark' ? 'text-white/40' : 'text-gray-400'
          }`}>Choose Category</label>

          <div className="relative">
            <button
              onClick={(e) => toggleDropdown('category', e)}
              className={`w-full flex items-center justify-between px-6 py-4 rounded-2xl border-2 transition-all active:scale-[0.99] ${
                theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white hover:bg-white/[0.07] hover:border-white/10' 
                  : 'bg-white border-gray-100 text-gray-900 shadow-sm hover:border-gray-200'
              } ${openDropdown === 'category' ? 'ring-4 ring-blue-500/10 border-blue-500/30' : ''}`}
            >
              <div className="flex items-center gap-3">
                <ServiceIcon 
                  icon={selectedCategory === 'Favorites' ? '⭐' : '📂'} 
                  size="sm" 
                  theme={theme}
                />
                <span className="text-[11px] font-black uppercase tracking-widest truncate max-w-[150px] sm:max-w-none">
                  {selectedCategory || 'Select Category'}
                </span>
              </div>
              <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${openDropdown === 'category' ? 'rotate-180 text-blue-500' : 'opacity-30'}`} />
            </button>

            {openDropdown === 'category' && (
              <div className={`absolute top-[calc(100%+8px)] left-0 right-0 z-[100] rounded-2xl border-2 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 ${
                theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-100'
              }`}>
                <div className="max-h-[300px] overflow-y-auto custom-scrollbar p-2 space-y-1">
                  <button
                    onClick={() => {
                      setSelectedCategory('Favorites');
                      setSelectedService(null);
                      setOpenDropdown(null);
                      triggerHaptic('selection');
                    }}
                    className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all group ${
                      selectedCategory === 'Favorites' 
                        ? 'bg-blue-600 text-white' 
                        : theme === 'dark' ? 'hover:bg-white/5 text-white/60 hover:text-white' : 'hover:bg-gray-50 text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    <ServiceIcon 
                      icon="⭐" 
                      size="sm" 
                      theme={selectedCategory === 'Favorites' ? 'light' : theme}
                      className={selectedCategory === 'Favorites' ? 'bg-white/20' : ''}
                    />
                    <div className="flex flex-col items-start">
                      <span className="text-[10px] font-black uppercase tracking-widest">Favorites</span>
                      <span className={`text-[8px] font-bold uppercase tracking-widest opacity-40 ${selectedCategory === 'Favorites' ? 'text-white' : ''}`}>Your saved services</span>
                    </div>
                  </button>

                  {Array.from(new Set(services
                    .filter(s => !selectedPlatformId || s.platforms?.id === selectedPlatformId)
                    .map(s => s.categories?.name || s.category || 'General')
                  )).sort().map(cat => (
                    <button
                      key={cat}
                      onClick={() => {
                        setSelectedCategory(cat);
                        setSelectedService(null);
                        setOpenDropdown(null);
                        triggerHaptic('selection');
                      }}
                      className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all group ${
                        selectedCategory === cat 
                          ? 'bg-blue-600 text-white' 
                          : theme === 'dark' ? 'hover:bg-white/5 text-white/60 hover:text-white' : 'hover:bg-gray-50 text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <ServiceIcon 
                        icon="📂" 
                        size="sm" 
                        theme={selectedCategory === cat ? 'light' : theme}
                        className={selectedCategory === cat ? 'bg-white/20' : ''}
                      />
                      <span className="text-[10px] font-black uppercase tracking-widest truncate">{cat}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Service Selector */}
        <div className="space-y-4">
          <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 ${
            theme === 'dark' ? 'text-white/40' : 'text-gray-400'
          }`}>Choose Service</label>

          <div className="relative">
            <button
              onClick={(e) => toggleDropdown('service', e)}
              className={`w-full flex items-center justify-between px-6 py-4 rounded-2xl border-2 transition-all active:scale-[0.99] ${
                theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white hover:bg-white/[0.07] hover:border-white/10' 
                  : 'bg-white border-gray-100 text-gray-900 shadow-sm hover:border-gray-200'
              } ${openDropdown === 'service' ? 'ring-4 ring-blue-500/10 border-blue-500/30' : ''}`}
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <ServiceIcon 
                  icon={selectedService ? getServiceIcon(selectedService) : '⚡'} 
                  name={selectedService?.name}
                  size="sm"
                  theme={theme}
                />
                <div className="flex flex-col items-start overflow-hidden">
                  <span className="text-[11px] font-black uppercase tracking-widest truncate w-full text-left">
                    {selectedService ? selectedService.name : 'Select Service'}
                  </span>
                  {selectedService && (
                    <span className="text-[9px] font-bold text-blue-500/60 uppercase tracking-widest">
                      {(() => {
                        const price = getPrice(selectedService.rate_per_1000_base * (1 + (getEffectiveMarkup(selectedService) / 100)));
                        return formatPrice(price.amount, price.currency);
                      })()} per 1000
                    </span>
                  )}
                </div>
              </div>
              <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${openDropdown === 'service' ? 'rotate-180 text-blue-500' : 'opacity-30'}`} />
            </button>

            {openDropdown === 'service' && (
              <div className={`absolute top-[calc(100%+8px)] left-0 right-0 z-[100] rounded-2xl border-2 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 ${
                theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-100'
              }`}>
                <div className={`p-4 border-b ${theme === 'dark' ? 'border-white/5' : 'border-gray-100'}`}>
                  <div className="relative">
                    <Search className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`} />
                    <input 
                      type="text"
                      placeholder="SEARCH SERVICES..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      className={`w-full pl-11 pr-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest focus:outline-none transition-all border-2 ${
                        theme === 'dark' 
                          ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10 focus:border-blue-500/50 focus:bg-white/[0.08]' 
                          : 'bg-gray-50 border-gray-100 text-gray-900 focus:border-blue-500/50 focus:bg-white'
                      }`}
                    />
                  </div>
                </div>
                <div className="max-h-[350px] overflow-y-auto custom-scrollbar p-2 space-y-1">
                  {sortedServices.length === 0 ? (
                    <div className="py-12 text-center">
                      <p className={`text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>
                        No services found
                      </p>
                    </div>
                  ) : (
                    sortedServices.map(service => (
                      <button
                        key={service.id}
                        onClick={() => {
                          setSelectedService(service);
                          setShowDescription(false);
                          setOrderFormData({
                            link: '',
                            quantity: service.min_qty || 0,
                            promo_code: '',
                            runs: 0,
                            interval: 0,
                            is_drip: false,
                            details: {}
                          });
                          setOpenDropdown(null);
                          triggerHaptic('medium');
                        }}
                        className={`w-full text-left px-4 py-4 rounded-xl transition-all group ${
                          selectedService?.id === service.id 
                            ? 'bg-blue-600 text-white shadow-lg' 
                            : theme === 'dark' ? 'hover:bg-white/5 text-white/60 hover:text-white' : 'hover:bg-gray-50 text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-4 mb-2">
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <ServiceIcon 
                              icon={getServiceIcon(service)} 
                              name={service.name}
                              size="md"
                              theme={selectedService?.id === service.id ? 'light' : theme}
                              className={selectedService?.id === service.id ? 'bg-white/20' : ''}
                            />
                            <span className="text-[11px] font-black uppercase tracking-tight leading-tight line-clamp-2 mt-0.5">{service.name}</span>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <span className={`text-[11px] font-black block ${selectedService?.id === service.id ? 'text-white' : 'text-blue-500'}`}>
                              {(() => {
                                const price = getPrice(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100)));
                                return formatPrice(price.amount, price.currency);
                              })()}
                            </span>
                            <span className={`text-[7px] font-bold uppercase tracking-widest opacity-40 ${selectedService?.id === service.id ? 'text-white' : ''}`}>Per 1000</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-md ${selectedService?.id === service.id ? 'bg-white/20' : 'bg-black/5 dark:bg-white/5'}`}>ID: {service.id}</span>
                          <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-md ${selectedService?.id === service.id ? 'bg-white/20' : 'bg-black/5 dark:bg-white/5'}`}>MIN: {service.min_qty.toLocaleString()}</span>
                          {service.eta_hint && (
                            <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-md ${selectedService?.id === service.id ? 'bg-white/20 text-white' : 'bg-blue-500/10 text-blue-500'}`}>{service.eta_hint}</span>
                          )}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Order Form or Details */}
      {selectedService && (
        <div className={`p-6 rounded-2xl border space-y-6 animate-in zoom-in-95 duration-300 relative ${
          theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-xl'
        }`}>
          {/* Service Header */}
          <div className="flex flex-col sm:flex-row gap-6">
            <div className="flex items-start gap-4 flex-1">
              <ServiceIcon 
                icon={getServiceIcon(selectedService)} 
                name={selectedService.name}
                size="xl"
                theme={theme}
              />
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[8px] font-black bg-blue-500/10 text-blue-500 uppercase tracking-widest">
                    {selectedService.platforms?.name || 'Service'}
                  </span>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      navigator.clipboard.writeText(selectedService.id.toString());
                      triggerHaptic('success');
                    }}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded-full border transition-all active:scale-90 flex-shrink-0 ${
                      theme === 'dark' ? 'bg-white/5 border-white/5 text-white/40 hover:text-white' : 'bg-gray-50 border-gray-200 text-gray-400 hover:text-gray-600'
                    }`}
                  >
                    <span className="text-[8px] font-black uppercase tracking-tighter">ID: {selectedService.id}</span>
                    <Copy className="w-2.5 h-2.5" />
                  </button>
                </div>
                <h4 className={`text-lg font-black uppercase tracking-tight leading-tight line-clamp-3 ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>{selectedService.name}</h4>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-3 gap-3 w-full sm:w-auto sm:min-w-[280px]">
              <div className={`p-4 rounded-2xl border flex flex-col items-center justify-center text-center flex-1 transition-all hover:scale-[1.02] ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'}`}>
                <span className="text-[8px] font-black text-gray-500 uppercase tracking-[0.2em] block mb-1.5">Price</span>
                <span className={`text-[12px] font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                  {(() => {
                    const price = getPrice(selectedService.rate_per_1000_base * (1 + (getEffectiveMarkup(selectedService) / 100)));
                    return formatPrice(price.amount, price.currency);
                  })()}
                </span>
                <span className="text-[7px] font-bold text-gray-400 uppercase tracking-tighter mt-0.5">/ 1k</span>
              </div>
              <div className={`p-4 rounded-2xl border flex flex-col items-center justify-center text-center flex-1 transition-all hover:scale-[1.02] ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'}`}>
                <span className="text-[8px] font-black text-gray-500 uppercase tracking-[0.2em] block mb-1.5">Limits</span>
                <span className={`text-[12px] font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                  {selectedService.min_qty.toLocaleString()}
                </span>
                <span className="text-[7px] font-bold text-gray-400 uppercase tracking-tighter mt-0.5">Minimum</span>
              </div>
              <div className={`p-4 rounded-2xl border flex flex-col items-center justify-center text-center flex-1 transition-all hover:scale-[1.02] ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'}`}>
                <span className="text-[8px] font-black text-gray-500 uppercase tracking-[0.2em] block mb-1.5">Speed</span>
                <span className={`text-[12px] font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{selectedService.eta_hint || 'Instant'}</span>
                <span className="text-[7px] font-bold text-gray-400 uppercase tracking-tighter mt-0.5">Average</span>
              </div>
            </div>
          </div>

          {/* Description Section */}
          <div className="space-y-3">
            <button 
              onClick={() => {
                setShowDescription(!showDescription);
                triggerHaptic('light');
              }}
              className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all ${
                theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'
              }`}
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-blue-500" />
                <span className="text-[9px] font-black text-blue-500 uppercase tracking-[0.2em]">Service Description</span>
              </div>
              <ChevronDown className={`w-4 h-4 text-blue-500 transition-transform duration-300 ${showDescription ? 'rotate-180' : ''}`} />
            </button>
            
            {showDescription && (
              <div className={`p-5 rounded-2xl border animate-in slide-in-from-top-2 duration-300 ${
                theme === 'dark' ? 'bg-white/5 border-white/5 text-white/60' : 'bg-white border-gray-100 text-gray-600'
              }`}>
                <p className="text-[10px] leading-relaxed font-medium whitespace-pre-wrap">
                  {selectedService.description || "Premium quality growth service with high retention and fast delivery. This service is optimized for best performance and stability."}
                </p>
              </div>
            )}
          </div>

          {/* Feature Badges */}
          <div className="flex flex-wrap gap-2">
            {selectedService.has_refill && (
              <Badge variant="outline" className="text-[8px] font-black uppercase tracking-widest px-2.5 py-1 border-green-500/20 text-green-500 bg-green-500/5">
                Refill Available
              </Badge>
            )}
            {selectedService.has_cancel && (
              <Badge variant="outline" className="text-[8px] font-black uppercase tracking-widest px-2.5 py-1 border-blue-500/20 text-blue-500 bg-blue-500/5">
                Cancel Available
              </Badge>
            )}
            <Badge variant="outline" className={`text-[8px] font-black uppercase tracking-widest px-2.5 py-1 ${
              theme === 'dark' ? 'border-white/10 text-white/40' : 'border-gray-200 text-gray-400'
            }`}>
              Type: {selectedService.type || 'Default'}
            </Badge>
          </div>

          <div className="space-y-6 pt-6 border-t border-white/5">
            {renderDynamicFields()}

            {/* Order Summary Card */}
            <div className={`p-6 rounded-3xl space-y-4 relative overflow-hidden transition-all ${
              theme === 'dark' ? 'bg-blue-600/10 border border-blue-500/20' : 'bg-blue-50 border border-blue-100'
            }`}>
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <Zap className="w-12 h-12 text-blue-500" />
              </div>
              
              <div className="flex justify-between items-center relative z-10">
                <div className="space-y-1">
                  <span className="text-[10px] font-black text-blue-500 uppercase tracking-[0.2em] block">Total Amount</span>
                  <div className="flex items-center gap-2">
                    <span className={`text-[9px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>
                      Wallet: {(() => {
                        const price = getPrice(user?.balance || 0);
                        return formatPrice(price.amount, price.currency, true);
                      })()}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className={`text-3xl font-black block tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                    {formatPrice(calculatedCost, user?.currency || 'USD')}
                  </span>
                  {calculatedCost > 0 && (
                    <span className="text-[9px] font-bold text-blue-500/60 uppercase tracking-widest">
                      {formatPrice(calculatedCost / (
                        (selectedService.type || '').toLowerCase().includes('comments') 
                          ? (orderFormData.details?.comments?.split('\n').filter((c: any) => c.trim()).length || 1)
                          : (orderFormData.quantity || 1)
                      ), user?.currency || 'USD')} / unit
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {validationError && (
                <div className={`flex items-center gap-3 px-5 py-4 rounded-2xl animate-in fade-in slide-in-from-top-2 duration-300 border ${
                  theme === 'dark' ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-red-50 border-red-100 text-red-600'
                }`}>
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <span className="text-[10px] font-black uppercase tracking-widest leading-tight">{validationError}</span>
                </div>
              )}

              <button
                onClick={() => handlePlaceOrder()}
                disabled={!canPlaceOrder || isOrdering}
                className={`w-full py-6 rounded-2xl font-black text-sm uppercase tracking-[0.3em] transition-all flex items-center justify-center gap-3 relative overflow-hidden active:scale-[0.98] ${
                  !canPlaceOrder || isOrdering
                    ? (theme === 'dark' ? 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5' : 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200')
                    : 'bg-blue-600 text-white shadow-[0_15px_30px_-5px_rgba(37,99,235,0.4)] hover:bg-blue-700 hover:shadow-blue-500/40 active:shadow-inner'
                }`}
              >
                {isOrdering ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="relative z-10">Processing...</span>
                  </>
                ) : (
                  <>
                    <Zap className={`w-5 h-5 ${canPlaceOrder ? 'animate-pulse' : ''}`} />
                    <span className="relative z-10">Confirm & Place Order</span>
                  </>
                )}
                {canPlaceOrder && !isOrdering && (
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full hover:animate-[shimmer_2s_infinite]" />
                )}
              </button>

              <button
                onClick={() => {
                  setSelectedService(null);
                  setShowDescription(false);
                  triggerHaptic('light');
                }}
                className={`w-full py-4 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 active:scale-[0.98] border group ${
                  theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white/40 hover:text-white/60 hover:border-white/20' 
                    : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100 hover:text-gray-700 hover:border-gray-300 shadow-sm'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
                <span>Change Service</span>
              </button>

              <div className="flex items-center justify-center gap-2 py-2">
                <ShieldCheck className={`w-3 h-3 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`} />
                <span className={`text-[8px] font-black uppercase tracking-[0.2em] ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>
                  Secure & Encrypted Transaction
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
