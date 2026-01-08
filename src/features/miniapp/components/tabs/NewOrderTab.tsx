import React from 'react';
import { Badge } from '@/components/ui/badge';
import { 
  Search, 
  Copy, 
  X, 
  ChevronDown, 
  ShieldCheck, 
  Loader2, 
  AlertCircle,
  RefreshCcw,
  Clock,
  Zap,
  ArrowLeft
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
      <div key="link" className="space-y-3">
        <div className="flex justify-between px-1">
          <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">{selectedService.field_labels?.link || 'Target Link'}</label>
          {selectedService.field_descriptions?.link && (
            <span className="text-[10px] font-bold text-blue-500/60 uppercase tracking-widest">{selectedService.field_descriptions.link}</span>
          )}
        </div>
        <input 
          type="text"
          placeholder="https://..."
          value={orderFormData.link}
          onChange={(e) => setOrderFormData((prev: any) => ({ ...prev, link: e.target.value }))}
          className={`w-full px-5 py-4 rounded-xl text-sm font-black focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all ${
            theme === 'dark' ? 'bg-white/5 border-white/10 text-white placeholder:text-white/10' : 'bg-gray-50 border-gray-200 text-gray-900 shadow-sm'
          }`}
        />
      </div>
    );

    // Dynamic fields from service (if any)
    if (selectedService.fields) {
      selectedService.fields.forEach((field: any) => {
        if (field.key === 'link' || field.key === 'quantity' || field.key === 'comments') return;
        
        fields.push(
          <div key={field.key} className="space-y-3">
            <div className="flex justify-between px-1">
              <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">{field.label}</label>
              {selectedService.field_descriptions?.[field.key] && (
                <span className="text-[9px] font-bold text-blue-500/60 uppercase tracking-widest">{selectedService.field_descriptions[field.key]}</span>
              )}
            </div>
            <input 
              type={field.type === 'number' ? 'number' : 'text'}
              placeholder={field.placeholder || ''}
              value={orderFormData.details?.[field.key] || ''}
              onChange={(e) => setOrderFormData((prev: any) => ({ 
                ...prev, 
                details: { ...prev.details, [field.key]: field.type === 'number' ? parseInt(e.target.value) || 0 : e.target.value }
              }))}
              className={`w-full px-5 py-4 rounded-xl text-sm font-black focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all ${
                theme === 'dark' ? 'bg-white/5 border-white/10 text-white placeholder:text-white/10' : 'bg-gray-50 border-gray-200 text-gray-900 shadow-sm'
              }`}
            />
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
    }

    // Quantity field (not for custom_comments)
    if (type !== 'custom_comments' && type !== 'comments' && type !== 'package') {
      fields.push(
        <div key="quantity" className="space-y-3">
          <div className="flex justify-between px-1">
            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">{selectedService.field_labels?.quantity || 'Quantity'}</label>
            <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">
              Min: {selectedService.min_qty} / Max: {selectedService.max_qty}
            </span>
          </div>
          <input 
            type="number"
            placeholder={`${selectedService.min_qty}+`}
            value={orderFormData.quantity || ''}
            onChange={(e) => {
              const val = parseInt(e.target.value) || 0;
              setOrderFormData((prev: any) => ({ ...prev, quantity: val }));
            }}
            className={`w-full px-5 py-4 rounded-xl text-sm font-black focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all ${
              theme === 'dark' ? 'bg-white/5 border-white/10 text-white placeholder:text-white/10' : 'bg-gray-50 border-gray-200 text-gray-900'
            }`}
          />
          {selectedService.field_descriptions?.quantity && (
            <p className={`text-[9px] font-medium px-4 ${
              theme === 'dark' ? 'text-white/20' : 'text-gray-400'
            }`}>
              {selectedService.field_descriptions?.quantity}
            </p>
          )}
        </div>
      );
    }

    // Custom Comments
    if (type === 'custom_comments' || type === 'comments') {
      fields.push(
        <div key="comments" className="space-y-3">
          <div className="flex justify-between px-1">
            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Comments (One per line)</label>
            <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">
              {orderFormData.details?.comments?.split('\n').filter((c: string) => c.trim().length > 0).length || 0} Comments
            </span>
          </div>
          <textarea 
            rows={5}
            placeholder="Write your comments here..."
            value={orderFormData.details?.comments || ''}
            onChange={(e) => setOrderFormData((prev: any) => ({ 
              ...prev, 
              details: { ...prev.details, comments: e.target.value }
            }))}
            className={`w-full px-5 py-4 rounded-xl text-sm font-black focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all resize-none ${
              theme === 'dark' ? 'bg-white/5 border-white/10 text-white placeholder:text-white/10' : 'bg-gray-50 border-gray-200 text-gray-900'
            }`}
          />
          {selectedService.field_descriptions?.comments && (
            <p className={`text-[9px] font-medium px-4 ${
              theme === 'dark' ? 'text-white/20' : 'text-gray-400'
            }`}>
              {selectedService.field_descriptions?.comments}
            </p>
          )}
        </div>
      );
    }

    // Subscription fields
    if (type === 'subscription') {
      fields.push(
        <div key="subscription-meta" className="grid grid-cols-2 gap-4">
          <div className="space-y-3">
            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest px-1">Posts Count</label>
            <input 
              type="number"
              placeholder="e.g. 10"
              value={orderFormData.details?.posts || ''}
              onChange={(e) => setOrderFormData((prev: any) => ({ 
                ...prev, 
                details: { ...prev.details, posts: parseInt(e.target.value) || 0 }
              }))}
              className={`w-full px-5 py-4 rounded-xl text-sm font-black focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all ${
                theme === 'dark' ? 'bg-white/5 border-white/10 text-white placeholder:text-white/10' : 'bg-gray-50 border-gray-200 text-gray-900'
              }`}
            />
          </div>
          <div className="space-y-3">
            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest px-1">Delay (Mins)</label>
            <select 
              value={orderFormData.details?.delay || 0}
              onChange={(e) => setOrderFormData((prev: any) => ({ 
                ...prev, 
                details: { ...prev.details, delay: parseInt(e.target.value) || 0 }
              }))}
              className={`w-full px-5 py-4 rounded-xl text-sm font-black focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all ${
                theme === 'dark' ? 'bg-white/5 border-white/10 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'
              }`}
            >
              <option value={0}>No Delay</option>
              <option value={5}>5 Mins</option>
              <option value={10}>10 Mins</option>
              <option value={30}>30 Mins</option>
              <option value={60}>1 Hour</option>
            </select>
          </div>
        </div>
      );
    }

    // Drip-feed option (if supported)
    if (selectedService.has_drip) {
      fields.push(
        <div key="drip-feed" className={`p-5 rounded-xl border space-y-4 ${
          theme === 'dark' ? 'bg-blue-500/5 border-blue-500/10' : 'bg-blue-50 border-blue-100'
        }`}>
          <div className="flex items-center gap-2 mb-2">
            <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse"></div>
            <span className="text-[10px] font-black text-blue-500 uppercase tracking-[0.3em]">Drip-Feed Options</span>
            <button 
              onClick={() => {
                setOrderFormData((prev: any) => ({ 
                  ...prev, 
                  runs: prev.runs > 0 ? 0 : 2,
                  interval: prev.runs > 0 ? 0 : 30
                }));
                triggerHaptic('selection');
              }}
              className={`ml-auto w-10 h-5 rounded-full relative transition-all ${
                orderFormData.runs > 0 ? 'bg-blue-600' : 'bg-gray-400/20'
              }`}
            >
              <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                orderFormData.runs > 0 ? 'right-0.5' : 'left-0.5'
              }`} />
            </button>
          </div>
          
          {orderFormData.runs > 0 && (
            <div className="grid grid-cols-2 gap-4 animate-in slide-in-from-top-4 duration-500">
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
                  value={orderFormData.runs || ''}
                  onChange={(e) => setOrderFormData((prev: any) => ({ ...prev, runs: parseInt(e.target.value) || 0 }))}
                  className={`w-full px-6 py-5 rounded-xl text-sm font-black focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all ${
                    theme === 'dark' ? 'bg-white/5 border-white/10 text-white placeholder:text-white/5' : 'bg-white border-gray-200 text-gray-900 shadow-sm'
                  }`}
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
                  placeholder="1+"
                  value={orderFormData.interval || ''}
                  onChange={(e) => setOrderFormData((prev: any) => ({ ...prev, interval: parseInt(e.target.value) || 0 }))}
                  className={`w-full px-6 py-5 rounded-xl text-sm font-black focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all ${
                    theme === 'dark' ? 'bg-white/5 border-white/10 text-white placeholder:text-white/5' : 'bg-white border-gray-200 text-gray-900 shadow-sm'
                  }`}
                />
              </div>
            </div>
          )}
        </div>
      );
    }

    // Promo Code Field
    fields.push(
      <div key="promo-code" className="space-y-3">
        <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 flex items-center gap-2 ${
          theme === 'dark' ? 'text-white/20' : 'text-gray-400'
        }`}>
          <Zap className="w-3.5 h-3.5" /> Promo Code
        </label>
        <div className="relative">
          <input
            type="text"
            placeholder="OPTIONAL"
            className={`w-full px-6 py-5 rounded-xl text-sm font-black focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all uppercase ${
              theme === 'dark' 
                ? 'bg-white/5 border-white/10 text-white placeholder:text-white/5' 
                : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-200 shadow-sm'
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
              className={`absolute right-3 top-1/2 -translate-y-1/2 px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all ${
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
      {/* Platform Selector */}
      <div className="space-y-3">
        <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 ${
          theme === 'dark' ? 'text-white/40' : 'text-gray-400'
        }`}>Choose a social media platform</label>
        
        <div className="relative">
          <button
            onClick={(e) => toggleDropdown('platform', e)}
            className={`w-full flex items-center justify-between px-5 py-4 rounded-xl border transition-all active:scale-[0.99] ${
              theme === 'dark' 
                ? 'bg-white/5 border-white/10 text-white' 
                : 'bg-white border-gray-200 text-gray-900 shadow-sm'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-xl">
                {selectedPlatformId 
                  ? getPlatformIcon(dbPlatforms.find(p => p.id === selectedPlatformId)?.name || '') 
                  : '🌐'}
              </span>
              <span className="text-sm font-black uppercase tracking-tight">
                {selectedPlatformId 
                  ? dbPlatforms.find(p => p.id === selectedPlatformId)?.name 
                  : 'Select Platform'}
              </span>
            </div>
            <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${openDropdown === 'platform' ? 'rotate-180' : ''}`} />
          </button>

          {openDropdown === 'platform' && (
            <div className={`absolute top-full left-0 right-0 mt-2 z-[100] rounded-xl border shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 ${
              theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-200'
            }`}>
              <div className="max-h-[300px] overflow-y-auto no-scrollbar py-2">
                <button
                  onClick={() => {
                    setSelectedPlatformId(null);
                    setSelectedCategory('Favorites');
                    setSelectedService(null);
                    setOpenDropdown(null);
                    triggerHaptic('selection');
                  }}
                  className={`w-full flex items-center gap-3 px-5 py-3 transition-all ${
                    !selectedPlatformId 
                      ? 'bg-blue-600 text-white' 
                      : theme === 'dark' ? 'hover:bg-white/5 text-white/60' : 'hover:bg-gray-50 text-gray-600'
                  }`}
                >
                  <span className="text-xl">🌐</span>
                  <span className="text-[10px] font-black uppercase tracking-widest">All Platforms</span>
                </button>
                {dbPlatforms.map(platform => (
                  <button
                    key={platform.id}
                    onClick={() => {
                      setSelectedPlatformId(platform.id);
                      setSelectedCategory(null);
                      setSelectedService(null);
                      setOpenDropdown(null);
                      triggerHaptic('selection');
                    }}
                    className={`w-full flex items-center gap-3 px-5 py-3 transition-all ${
                      selectedPlatformId === platform.id 
                        ? 'bg-blue-600 text-white' 
                        : theme === 'dark' ? 'hover:bg-white/5 text-white/60' : 'hover:bg-gray-50 text-gray-600'
                    }`}
                  >
                    <span className="text-xl">{getPlatformIcon(platform.name)}</span>
                    <span className="text-[10px] font-black uppercase tracking-widest truncate">{platform.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Category Selector */}
      <div className="space-y-3">
        <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 ${
          theme === 'dark' ? 'text-white/40' : 'text-gray-400'
        }`}>Choose a category</label>

        <div className="relative">
          <button
            onClick={(e) => toggleDropdown('category', e)}
            className={`w-full flex items-center justify-between px-5 py-4 rounded-xl border transition-all active:scale-[0.99] ${
              theme === 'dark' 
                ? 'bg-white/5 border-white/10 text-white' 
                : 'bg-white border-gray-200 text-gray-900 shadow-sm'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-xl">📂</span>
              <span className="text-sm font-black uppercase tracking-tight">
                {selectedCategory || 'Select Category'}
              </span>
            </div>
            <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${openDropdown === 'category' ? 'rotate-180' : ''}`} />
          </button>

          {openDropdown === 'category' && (
            <div className={`absolute top-full left-0 right-0 mt-2 z-[100] rounded-xl border shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 ${
              theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-200'
            }`}>
              <div className="max-h-[300px] overflow-y-auto no-scrollbar py-2">
                <button
                  onClick={() => {
                    setSelectedCategory('Favorites');
                    setSelectedService(null);
                    setOpenDropdown(null);
                    triggerHaptic('selection');
                  }}
                  className={`w-full flex items-center gap-3 px-5 py-3 transition-all ${
                    selectedCategory === 'Favorites' 
                      ? 'bg-blue-600 text-white' 
                      : theme === 'dark' ? 'hover:bg-white/5 text-white/60' : 'hover:bg-gray-50 text-gray-600'
                  }`}
                >
                  <span className="text-xl">⭐</span>
                  <span className="text-[10px] font-black uppercase tracking-widest">Favorites</span>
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
                    className={`w-full flex items-center gap-3 px-5 py-3 transition-all ${
                      selectedCategory === cat 
                        ? 'bg-blue-600 text-white' 
                        : theme === 'dark' ? 'hover:bg-white/5 text-white/60' : 'hover:bg-gray-50 text-gray-600'
                    }`}
                  >
                    <span className="text-xl">📂</span>
                    <span className="text-[10px] font-black uppercase tracking-widest truncate">{cat}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Service Selector */}
      <div className="space-y-3">
        <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-1 ${
          theme === 'dark' ? 'text-white/40' : 'text-gray-400'
        }`}>Choose a service</label>

        <div className="relative">
          <button
            onClick={(e) => toggleDropdown('service', e)}
            className={`w-full flex items-center justify-between px-5 py-4 rounded-xl border transition-all active:scale-[0.99] ${
              theme === 'dark' 
                ? 'bg-white/5 border-white/10 text-white' 
                : 'bg-white border-gray-200 text-gray-900 shadow-sm'
            }`}
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <span className="text-xl flex-shrink-0">
                {selectedService ? getServiceIcon(selectedService) : '⚡'}
              </span>
              <span className="text-sm font-black uppercase tracking-tight truncate text-left">
                {selectedService ? selectedService.name : 'Select Service'}
              </span>
            </div>
            <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${openDropdown === 'service' ? 'rotate-180' : ''}`} />
          </button>

          {openDropdown === 'service' && (
            <div className={`absolute top-full left-0 right-0 mt-2 z-[100] rounded-xl border shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 ${
              theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-200'
            }`}>
              <div className={`p-3 border-b ${theme === 'dark' ? 'border-white/5' : 'border-gray-100'}`}>
                <div className="relative">
                  <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`} />
                  <input 
                    type="text"
                    placeholder="SEARCH SERVICES..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    className={`w-full pl-9 pr-3 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest focus:outline-none transition-all ${
                      theme === 'dark' ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10' : 'bg-gray-50 border-gray-200 text-gray-900'
                    }`}
                  />
                </div>
              </div>
              <div className="max-h-[350px] overflow-y-auto no-scrollbar py-2">
                {sortedServices.length === 0 ? (
                  <div className="py-8 text-center">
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
                      className={`w-full text-left px-5 py-3 transition-all border-b last:border-0 ${
                        theme === 'dark' ? 'border-white/5' : 'border-gray-50'
                      } ${
                        selectedService?.id === service.id 
                          ? 'bg-blue-600 text-white' 
                          : theme === 'dark' ? 'hover:bg-white/5 text-white/60' : 'hover:bg-gray-50 text-gray-600'
                      }`}
                    >
                      <div className="flex justify-between items-start gap-3 mb-1">
                        <span className="text-[10px] font-black uppercase tracking-tight leading-tight line-clamp-2">{service.name}</span>
                        <span className={`text-[10px] font-black whitespace-nowrap ${selectedService?.id === service.id ? 'text-white' : 'text-blue-500'}`}>
                          {(() => {
                            const price = getPrice(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100)));
                            return formatPrice(price.amount, price.currency);
                          })()}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <span className={`text-[8px] font-bold uppercase tracking-widest opacity-60`}>ID: {service.id}</span>
                        <span className={`text-[8px] font-bold uppercase tracking-widest opacity-60`}>MIN: {service.min_qty}</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Order Form or Details */}
      {selectedService && (
        <div className={`p-6 rounded-xl border space-y-6 animate-in zoom-in-95 duration-300 relative ${
          theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-xl'
        }`}>
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${
                theme === 'dark' ? 'bg-white/5 border border-white/5' : 'bg-gray-50 border border-gray-100'
              }`}>
                {getServiceIcon(selectedService)}
              </div>
              <div className="space-y-1 flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest truncate">{selectedService.platforms?.name}</span>
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(selectedService.id.toString());
                      triggerHaptic('success');
                    }}
                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded-2xl border transition-all active:scale-90 flex-shrink-0 ${
                      theme === 'dark' ? 'bg-white/5 border-white/5 text-white/20' : 'bg-gray-50 border-gray-200 text-gray-400'
                    }`}
                  >
                    <span className="text-[7px] font-black">#{selectedService.id}</span>
                    <Copy className="w-2 h-2" />
                  </button>
                </div>
                <h4 className={`text-lg font-black uppercase tracking-tight leading-tight break-all sm:break-words line-clamp-3 ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>{selectedService.name}</h4>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className={`p-3 rounded-xl border flex flex-col items-center justify-center text-center ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'}`}>
                <span className="text-[7px] font-black text-gray-500 uppercase tracking-widest block mb-1">Rate / 1k</span>
                <span className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                  {(() => {
                    const price = getPrice(selectedService.rate_per_1000_base * (1 + (getEffectiveMarkup(selectedService) / 100)));
                    return formatPrice(price.amount, price.currency);
                  })()}
                </span>
              </div>
              <div className={`p-3 rounded-xl border flex flex-col items-center justify-center text-center ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'}`}>
                <span className="text-[7px] font-black text-gray-500 uppercase tracking-widest block mb-1">Min / Max</span>
                <span className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                  {selectedService.min_qty.toLocaleString()} - {selectedService.max_qty.toLocaleString()}
                </span>
              </div>
              <div className={`p-3 rounded-xl border flex flex-col items-center justify-center text-center ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'}`}>
                <span className="text-[7px] font-black text-gray-500 uppercase tracking-widest block mb-1">Avg. Time</span>
                <span className={`text-xs font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{selectedService.eta_hint || 'Instant'}</span>
              </div>
            </div>

            <div className="space-y-2">
              <button 
                onClick={() => setShowDescription(!showDescription)}
                className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all ${
                  theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'
                }`}
              >
                <span className="text-[9px] font-black text-blue-500 uppercase tracking-widest">Service Description</span>
                <ChevronDown className={`w-4 h-4 text-blue-500 transition-transform duration-300 ${showDescription ? 'rotate-180' : ''}`} />
              </button>
              
              {showDescription && (
                <div className={`p-4 rounded-xl border animate-in slide-in-from-top-2 duration-300 ${
                  theme === 'dark' ? 'bg-white/5 border-white/5 text-white/60' : 'bg-white border-gray-100 text-gray-600'
                }`}>
                  <p className="text-[10px] leading-relaxed font-medium whitespace-pre-wrap">
                    {selectedService.description || "Premium quality growth service with high retention and fast delivery. This service is optimized for best performance and stability."}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedService.has_refill && (
                <Badge variant="outline" className="text-[8px] font-black uppercase tracking-widest px-2 py-1 border-green-500/20 text-green-500 bg-green-500/5">
                  Refill Available
                </Badge>
              )}
              {selectedService.has_cancel && (
                <Badge variant="outline" className="text-[8px] font-black uppercase tracking-widest px-2 py-1 border-blue-500/20 text-blue-500 bg-blue-500/5">
                  Cancel Available
                </Badge>
              )}
              {selectedService.type && (
                <Badge variant="outline" className={`text-[8px] font-black uppercase tracking-widest px-2 py-1 ${
                  theme === 'dark' ? 'border-white/10 text-white/40' : 'border-gray-200 text-gray-400'
                }`}>
                  Type: {selectedService.type}
                </Badge>
              )}
            </div>

            <div className="space-y-6 pt-4 border-t border-white/5">
              {renderDynamicFields()}

              <div className={`p-6 rounded-xl space-y-4 ${
                theme === 'dark' ? 'bg-blue-600/10' : 'bg-blue-50'
              }`}>
                <div className="flex justify-between items-center">
                  <div className="space-y-1">
                    <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest block">Total Charge</span>
                    <span className={`text-[8px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>
                      Balance: {(() => {
                        const price = getPrice(user?.balance || 0);
                        return formatPrice(price.amount, price.currency, true);
                      })()}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className={`text-2xl font-black block ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                      {formatPrice(calculatedCost, user?.currency || 'USD')}
                    </span>
                    {calculatedCost > 0 && (
                      <span className="text-[9px] font-bold text-blue-500/60 uppercase tracking-wider">
                        {formatPrice(calculatedCost / (
                          (selectedService.type || '').toLowerCase().includes('comments') 
                            ? (orderFormData.details?.comments?.split('\n').filter((c: any) => c.trim()).length || 1)
                            : (orderFormData.quantity || 1)
                        ), user?.currency || 'USD')} per unit
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {validationError && (
                  <div className={`flex items-center gap-2 px-4 py-3 rounded-xl animate-in fade-in slide-in-from-top-1 duration-200 ${
                    theme === 'dark' ? 'bg-red-500/10 text-red-400' : 'bg-red-50 text-red-600'
                  }`}>
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-widest leading-tight">{validationError}</span>
                  </div>
                )}

                <button
                  onClick={() => handlePlaceOrder()}
                  disabled={!canPlaceOrder || isOrdering}
                  className={`w-full py-5 rounded-2xl font-black text-sm uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 relative overflow-hidden active:scale-[0.98] ${
                    !canPlaceOrder || isOrdering
                      ? (theme === 'dark' ? 'bg-white/5 text-white/20 cursor-not-allowed' : 'bg-gray-100 text-gray-400 cursor-not-allowed')
                      : 'bg-blue-600 text-white shadow-[0_8px_30px_rgb(37,99,235,0.3)] hover:bg-blue-700 active:shadow-inner'
                  }`}
                >
                  {isOrdering ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-5 h-5" />
                      <span>Place Order</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => {
                    setSelectedService(null);
                    setShowDescription(false);
                    triggerHaptic('light');
                  }}
                  className={`w-full py-4 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 active:scale-[0.98] border ${
                    theme === 'dark' 
                      ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                      : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'
                  }`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Cancel & Go Back</span>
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
        </div>
      )}
    </div>
  );
};
