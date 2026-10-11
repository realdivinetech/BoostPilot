import React from 'react';
import { cn } from '@/lib/shared/utils';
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
  Heart,
  Info
} from 'lucide-react';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { getPlatformIcon, getServiceIcon, getEffectiveMarkup, formatPrice, getDisplayHealth } from '../../utils';

interface NewOrderTabProps {
  theme: 'dark' | 'light';
  loading: boolean;
  dbPlatforms: any[];
  dbCategories: any[];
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
  promoError: string | null;
  handlePlaceOrder: (e?: React.FormEvent) => void;
  canPlaceOrder: boolean;
  isOrdering: boolean;
  user: any;
  getPrice: (amount: number, fromCurrency?: string, includeSpread?: boolean, allowUSDfallback?: boolean, targetCurrencyOverride?: string) => { amount: number; currency: string };
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
  favorites: number[];
  toggleFavorite: (id: number) => void;
  ServicesSkeleton: React.ComponentType<{ theme: 'dark' | 'light' }>;
  handleApplyPromo: () => void;
  appliedPromo: any;
  isValidatingPromo: boolean;
  setAppliedPromo: (promo: any) => void;
  termsAccepted: boolean;
  setTermsAccepted: (accepted: boolean) => void;
}

export const NewOrderTab: React.FC<NewOrderTabProps> = ({
  theme,
  loading,
  dbPlatforms,
  dbCategories,
  selectedPlatformId,
  setSelectedPlatformId,
  selectedCategory,
  setSelectedCategory,
  isPlatformCollapsed: _isPlatformCollapsed,
  setIsPlatformCollapsed: _setIsPlatformCollapsed,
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
  promoError,
  handlePlaceOrder,
  canPlaceOrder,
  isOrdering,
  user,
  getPrice,
  triggerHaptic,
  favorites,
  toggleFavorite,
  ServicesSkeleton,
  handleApplyPromo,
  appliedPromo,
  isValidatingPromo,
  setAppliedPromo,
  termsAccepted,
  setTermsAccepted
}) => {
  const [_openDropdown, setOpenDropdown] = React.useState<'platform' | 'category' | 'service' | null>(null);

  React.useEffect(() => {
    const handleClickOutside = () => setOpenDropdown(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const _toggleDropdown = (dropdown: 'platform' | 'category' | 'service', e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenDropdown(prev => prev === dropdown ? null : dropdown);
    triggerHaptic('light');
  };

  const isLinkValid = (link: string, label: string = '') => {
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
  };

  const renderDynamicFields = () => {
    if (!selectedService) return null;

    const type = selectedService.type || 'default';
    const fields: React.ReactNode[] = [];
    const fieldLabel = selectedService.field_labels?.link || 'Target Link';
    const linkError = orderFormData.link && !isLinkValid(orderFormData.link, fieldLabel);

    // Link field
    fields.push(
      <div key="link" className="space-y-1.5 group animate-in slide-in-from-top-1 duration-300">
        <div className="flex justify-between px-1">
          <div className="flex items-center gap-1.5">
            <div className={`w-4 h-4 rounded flex items-center justify-center ${
              linkError 
                ? 'bg-red-500/10 text-red-500' 
                : (theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600')
            }`}>
              {linkError ? <AlertCircle className="w-2 h-2" /> : <Search className="w-2 h-2" />}
            </div>
            <label className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
              linkError
                ? 'text-red-500'
                : (theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600')
            }`}>{fieldLabel}</label>
          </div>
          {linkError ? (
            <span className="text-[9px] font-black text-red-500 uppercase tracking-widest animate-pulse">
              Invalid {fieldLabel.includes('Username') ? 'Username' : 'Link'} Format
            </span>
          ) : (
            selectedService.field_descriptions?.link && (
              <span className="text-[9px] font-bold text-blue-500/60 uppercase tracking-widest">{selectedService.field_descriptions.link}</span>
            )
          )}
        </div>
        <div className="relative">
          <input 
            type="text"
            aria-label={fieldLabel || 'Link'}
            placeholder="https://..."
            value={orderFormData.link}
            onChange={(e) => setOrderFormData((prev: any) => ({ ...prev, link: e.target.value }))}
            className={`w-full px-3 py-2 rounded-lg text-base font-black focus:outline-none transition-all border ${
              linkError
                ? (theme === 'dark' ? 'bg-red-500/5 border-red-500/50 text-white focus:border-red-500' : 'bg-red-50 border-red-200 text-red-900 focus:border-red-500')
                : (theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10 focus:border-blue-500/50 focus:bg-white/[0.08]' 
                    : 'bg-white border-gray-100 text-gray-900 shadow-sm focus:border-blue-500/50 focus:bg-gray-50/30')
            }`}
          />
        </div>
      </div>
    );

    // Dynamic fields from service
    if (selectedService.fields) {
      selectedService.fields.forEach((field: any) => {
        if (field.key === 'link' || field.key === 'quantity' || field.key === 'comments') return;
        
        fields.push(
          <div key={field.key} className="space-y-1.5 group">
            <div className="flex justify-between px-1">
              <label className={`text-[8px] font-black uppercase tracking-widest transition-colors ${
                theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
              }`}>{field.label}</label>
              {selectedService.field_descriptions?.[field.key] && (
                <span className="text-[10px] font-bold text-blue-500/60 uppercase tracking-widest">{selectedService.field_descriptions[field.key]}</span>
              )}
            </div>
            <div className="relative">
              <input 
                type={field.type === 'number' ? 'number' : 'text'}
                aria-label={field.label}
                placeholder={field.placeholder || ''}
                value={orderFormData.details?.[field.key] ?? ''}
                onChange={(e) => setOrderFormData((prev: any) => ({ 
                  ...prev, 
                  details: { ...prev.details, [field.key]: field.type === 'number' ? (e.target.value === '' ? '' : parseInt(e.target.value) || 0) : e.target.value }
                }))}
                className={`w-full px-3 py-2 rounded-lg text-base font-black focus:outline-none transition-all border ${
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

    // Quantity field
    if (type !== 'custom_comments' && type !== 'comments' && type !== 'package') {
      fields.push(
        <div key="quantity" className="space-y-1.5 group animate-in slide-in-from-top-1 duration-300">
          <div className="flex justify-between px-1">
            <div className="flex items-center gap-1.5">
              <div className={`w-4 h-4 rounded flex items-center justify-center ${theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                <Zap className="w-2 h-2" />
              </div>
              <label className={`text-[8px] font-black uppercase tracking-widest transition-colors ${
                theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
              }`}>{selectedService.field_labels?.quantity || 'Quantity'}</label>
            </div>
            <span className={`text-[10px] font-semibold uppercase tracking-widest ${
              theme === 'dark' ? 'text-blue-400/60' : 'text-blue-500/60'
            }`}>
              {selectedService.min_qty.toLocaleString()} - {selectedService.max_qty.toLocaleString()}
            </span>
          </div>
          <div className="relative">
            <input 
              type="number"
              aria-label={selectedService.field_labels?.quantity || 'Quantity'}
              placeholder={`${selectedService.min_qty}+`}
              value={orderFormData.quantity ?? ''}
              onChange={(e) => setOrderFormData((prev: any) => ({ ...prev, quantity: e.target.value === '' ? '' : parseInt(e.target.value) || 0 }))}
              className={`w-full px-3 py-2 rounded-lg text-base font-black focus:outline-none transition-all border ${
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
        <div key="comments" className="space-y-1.5 group animate-in slide-in-from-top-1 duration-300">
          <div className="flex justify-between px-1">
            <div className="flex items-center gap-1.5">
              <div className={`w-4 h-4 rounded flex items-center justify-center ${theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                <Copy className="w-2 h-2" />
              </div>
              <label className={`text-[8px] font-black uppercase tracking-widest transition-colors ${
                theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
              }`}>Comments</label>
            </div>
            <span className="text-[10px] font-semibold text-blue-500 uppercase tracking-widest">
              {orderFormData.details?.comments?.split('\n').filter((c: string) => c.trim().length > 0).length || 0} Lines
            </span>
          </div>
          <div className="relative">
            <textarea 
              rows={3}
              aria-label="Comments, one per line"
              placeholder="One comment per line..."
              value={orderFormData.details?.comments || ''}
              onChange={(e) => setOrderFormData((prev: any) => ({ 
                ...prev, 
                details: { ...prev.details, comments: e.target.value }
              }))}
              className={`w-full px-3 py-2 rounded-lg text-base font-black focus:outline-none transition-all border resize-none ${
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
        <div key="subscription-meta" className="grid grid-cols-2 gap-2 animate-in slide-in-from-top-1 duration-300">
          <div className="space-y-1.5 group">
            <div className="flex items-center gap-1.5 px-1">
              <div className={`w-4 h-4 rounded flex items-center justify-center ${theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                <Zap className="w-2 h-2" />
              </div>
              <label className={`text-[8px] font-black uppercase tracking-widest transition-colors ${
                theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
              }`}>Posts</label>
            </div>
            <div className="relative">
              <input 
                type="number"
                placeholder="Count"
                value={orderFormData.details?.posts ?? ''}
                onChange={(e) => setOrderFormData((prev: any) => ({ 
                  ...prev, 
                  details: { ...prev.details, posts: e.target.value === '' ? '' : parseInt(e.target.value) || 0 }
                }))}
                className={`w-full px-3 py-2 rounded-lg text-base font-black focus:outline-none transition-all border ${
                  theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10 focus:border-blue-500/50 focus:bg-white/[0.08]' 
                    : 'bg-white border-gray-100 text-gray-900 shadow-sm focus:border-blue-500/50 focus:bg-gray-50/30'
                }`}
              />
            </div>
          </div>
          <div className="space-y-1.5 group">
            <div className="flex items-center gap-1.5 px-1">
              <div className={`w-4 h-4 rounded flex items-center justify-center ${theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                <Clock className="w-2 h-2" />
              </div>
              <label className={`text-[8px] font-black uppercase tracking-widest transition-colors ${
                theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
              }`}>Delay</label>
            </div>
            <div className="relative">
              <select 
                value={orderFormData.details?.delay || 0}
                onChange={(e) => setOrderFormData((prev: any) => ({ 
                  ...prev, 
                  details: { ...prev.details, delay: parseInt(e.target.value) || 0 }
                }))}
                className={`w-full px-3 py-2 rounded-lg text-base font-black focus:outline-none transition-all border appearance-none ${
                  theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white focus:border-blue-500/50 focus:bg-white/[0.08]' 
                    : 'bg-white border-gray-100 text-gray-900 shadow-sm focus:border-blue-500/50 focus:bg-gray-50/30'
                }`}
              >
                <option value={0}>Instant</option>
                <option value={5}>5m</option>
                <option value={10}>10m</option>
                <option value={30}>30m</option>
                <option value={60}>1h</option>
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                <ChevronDown className="w-2.5 h-2.5 opacity-40" />
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Drip-feed option
    if (selectedService.has_drip) {
      fields.push(
        <div key="drip-feed" className={`p-3 rounded-xl border transition-all duration-300 ${
          orderFormData.runs > 0 
            ? (theme === 'dark' ? 'bg-blue-500/10 border-blue-500/30' : 'bg-blue-50 border-blue-200') 
            : (theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100')
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-300 ${
                orderFormData.runs > 0 
                  ? 'bg-blue-500 text-white shadow-md' 
                  : (theme === 'dark' ? 'bg-white/5 text-white/20' : 'bg-white text-gray-300 border border-gray-100')
              }`}>
                <RefreshCcw className={`w-3 h-3 ${orderFormData.runs > 0 ? 'animate-spin-slow' : ''}`} />
              </div>
              <div>
                <span className={`text-[8px] font-black uppercase tracking-widest block ${
                  orderFormData.runs > 0 ? 'text-blue-500' : (theme === 'dark' ? 'text-white/40' : 'text-gray-500')
                }`}>Drip-Feed</span>
                <span className={`text-[10px] font-bold uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                }`}>Automated</span>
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
              className={`w-8 h-4 rounded-full relative transition-all duration-300 p-0.5 ${
                orderFormData.runs > 0 
                  ? 'bg-blue-500' 
                  : (theme === 'dark' ? 'bg-white/10' : 'bg-gray-200')
              }`}
            >
              <div className={`w-3 h-3 rounded-full transition-all duration-300 shadow-sm ${
                orderFormData.runs > 0 ? 'bg-white' : (theme === 'dark' ? 'bg-white/20' : 'bg-gray-400')
              } ${
                orderFormData.runs > 0 ? 'translate-x-4' : 'translate-x-0'
              }`} />
            </button>
          </div>
          
          {orderFormData.runs > 0 && (
            <div className="mt-3 space-y-3 animate-in slide-in-from-top-1 fade-in duration-300">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5 group">
                  <div className="flex items-center gap-1.5 px-1">
                    <Zap className={`w-2.5 h-2.5 ${theme === 'dark' ? 'text-blue-400' : 'text-blue-500'}`} />
                    <label className={`text-[8px] font-black uppercase tracking-widest transition-colors ${
                      theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
                    }`}>Runs</label>
                  </div>
                  <div className="relative">
                    <input 
                      type="number"
                      min="2"
                      placeholder="Min 2"
                      value={orderFormData.runs ?? ''}
                      onChange={(e) => setOrderFormData((prev: any) => ({ ...prev, runs: e.target.value === '' ? '' : parseInt(e.target.value) || 0 }))}
                      className={`w-full px-3 py-2 rounded-lg text-base font-black focus:outline-none transition-all border ${
                        theme === 'dark' 
                          ? 'bg-white/5 border-white/5 text-white focus:border-blue-500/50' 
                          : 'bg-white border-blue-100 text-gray-900 shadow-sm focus:border-blue-500/50'
                      }`}
                    />
                  </div>
                </div>
                <div className="space-y-1.5 group">
                  <div className="flex items-center gap-1.5 px-1">
                    <Clock className={`w-2.5 h-2.5 ${theme === 'dark' ? 'text-blue-400' : 'text-blue-500'}`} />
                    <label className={`text-[8px] font-black uppercase tracking-widest transition-colors ${
                      theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
                    }`}>Interval</label>
                  </div>
                  <div className="relative">
                    <input 
                      type="number"
                      min="1"
                      placeholder="Min 1"
                      value={orderFormData.interval ?? ''}
                      onChange={(e) => setOrderFormData((prev: any) => ({ ...prev, interval: e.target.value === '' ? '' : parseInt(e.target.value) || 0 }))}
                      className={`w-full px-3 py-2 rounded-lg text-base font-black focus:outline-none transition-all border ${
                        theme === 'dark' 
                          ? 'bg-white/5 border-white/5 text-white focus:border-blue-500/50' 
                          : 'bg-white border-blue-100 text-gray-900 shadow-sm focus:border-blue-500/50'
                      }`}
                    />
                  </div>
                </div>
              </div>

              <div className={`p-2 rounded-lg flex items-start gap-2 transition-all duration-300 ${
                theme === 'dark' 
                  ? 'bg-blue-500/10 border border-blue-500/20 text-blue-400' 
                  : 'bg-blue-50 border border-blue-100 text-blue-700'
              }`}>
                <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                <div className="space-y-0.5">
                  <p className="text-[9px] font-black uppercase tracking-widest">Preview</p>
                  <p className="text-[8px] font-bold opacity-80 leading-tight">
                    <span className="text-blue-500 font-black">{(orderFormData.runs * (orderFormData.quantity || 0)).toLocaleString()}</span> total over <span className="text-blue-500 font-black">{(orderFormData.runs * (orderFormData.interval || 0))}m</span>.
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
      <div key="promo-code" className="space-y-1.5 group">
        <label className={`text-[8px] font-black uppercase tracking-widest px-1 transition-colors ${
          theme === 'dark' ? 'text-white/40 group-focus-within:text-blue-400' : 'text-gray-500 group-focus-within:text-blue-600'
        }`}>
          <Zap className="w-2.5 h-2.5 inline-block mr-1" /> Promo Code
        </label>
        <div className="relative">
          <input
            type="text"
            aria-label="Promo code"
            placeholder="OPTIONAL"
            className={`w-full px-3 py-2 rounded-lg text-base font-black focus:outline-none transition-all uppercase border ${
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
              className={`absolute right-1 top-1/2 -translate-y-1/2 px-2 py-1 rounded-md text-[10px] font-semibold uppercase tracking-wider transition-all ${
                isValidatingPromo 
                  ? 'opacity-50 cursor-not-allowed' 
                  : 'hover:scale-105 active:scale-95'
              } ${
                theme === 'dark' ? 'bg-blue-500 text-white' : 'bg-blue-600 text-white shadow-md'
              }`}
            >
              {isValidatingPromo ? <Loader2 className="w-2 h-2 animate-spin" /> : 'Apply'}
            </button>
          )}
          {appliedPromo && appliedPromo.code === orderFormData.promo_code && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 animate-in fade-in zoom-in duration-300">
              <span className="text-[10px] font-semibold text-green-500 uppercase tracking-widest">Applied</span>
              <div className="w-1 h-1 bg-green-500 rounded-full animate-pulse shadow-[0_0_5px_rgba(34,197,94,0.5)]" />
            </div>
          )}
        </div>
        {promoError && (
          <p role="alert" className="px-1 text-[9px] font-black uppercase tracking-widest text-red-500 animate-in fade-in slide-in-from-top-1 duration-300">
            {promoError}
          </p>
        )}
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
      if (appliedPromo.type === 'percent') {
        total = total * (1 - (appliedPromo.discount_value / 100));
      } else {
        total = Math.max(0, total - appliedPromo.discount_value);
      }
    }

    return total;
  })();

  const costInUserCurrency = getPrice(calculatedCost, 'USD', false).amount;
  const userBalanceInUserCurrency = getPrice(Number(user?.balance) || 0, 'USD', false).amount;
  const hasEnoughBalance = userBalanceInUserCurrency >= (costInUserCurrency - 0.000001);

  if (loading) {
    return <ServicesSkeleton theme={theme} />;
  }

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-24">
      {/* Platform Selector - Two Column Grid */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <div className={`w-1 h-3 rounded-full ${theme === 'dark' ? 'bg-blue-500' : 'bg-blue-600'}`} />
            <label className={`text-[9px] font-black uppercase tracking-[0.2em] ${
              theme === 'dark' ? 'text-white/40' : 'text-gray-400'
            }`}>Select Platform</label>
          </div>
          <button 
            onClick={() => {
              setOrderFormData({ link: '', quantity: 0, promo_code: '', runs: 0, interval: 0, details: {} });
              setAppliedPromo(null);
              triggerHaptic('light');
            }}
            className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${
              theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-white/40' : 'bg-gray-100 hover:bg-gray-200 text-gray-500'
            }`}
          >
            Reset Form
          </button>
        </div>
        
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              setSelectedPlatformId(null);
              setSelectedCategory(null);
              setSelectedService(null);
              triggerHaptic('selection');
            }}
            className={`flex items-center gap-2 px-4 py-3 rounded-2xl transition-all border text-[10px] font-black uppercase tracking-widest active:scale-95 ${
              !selectedPlatformId && selectedCategory !== 'Favorites'
                ? 'bg-[#2E6FF2] border-[#2E6FF2] text-white shadow-[0_4px_12px_rgba(46,111,242,0.3)]' 
                : theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/40' 
                  : 'bg-white border-gray-200 text-gray-500 shadow-sm'
            }`}
          >
            <div className="w-4 h-4 flex items-center justify-center text-xs">🚀</div>
            <span>All Platforms</span>
          </button>

          <button
            onClick={() => {
              setSelectedPlatformId(null);
              setSelectedCategory('Favorites');
              setSelectedService(null);
              triggerHaptic('selection');
            }}
            className={`flex items-center gap-2 px-4 py-3 rounded-2xl transition-all border text-[10px] font-black uppercase tracking-widest active:scale-95 ${
              !selectedPlatformId && selectedCategory === 'Favorites'
                ? 'bg-[#2E6FF2] border-[#2E6FF2] text-white shadow-[0_4px_12px_rgba(46,111,242,0.3)]' 
                : theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/40' 
                  : 'bg-white border-gray-200 text-gray-500 shadow-sm'
            }`}
          >
            <div className="w-4 h-4 flex items-center justify-center text-xs">⭐</div>
            <span>Favorites</span>
          </button>

          {dbPlatforms.filter(p => p.is_active !== false).map(platform => (
            <button
              key={platform.id}
              onClick={() => {
                setSelectedPlatformId(platform.id);
                setSelectedCategory(null);
                setSelectedService(null);
                triggerHaptic('selection');
              }}
              className={`flex items-center gap-2 px-4 py-3 rounded-2xl transition-all border text-[10px] font-black uppercase tracking-widest active:scale-95 ${
                selectedPlatformId === platform.id 
                  ? 'bg-[#2E6FF2] border-[#2E6FF2] text-white shadow-[0_4px_12px_rgba(46,111,242,0.3)]' 
                  : theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white/60 hover:bg-white/10' 
                    : 'bg-white border-gray-100 text-gray-500 shadow-sm hover:bg-gray-50'
              }`}
            >
              <ServiceIcon 
                icon={platform.icon || getPlatformIcon(platform.name)} 
                name={platform.name}
                size="xs"
                theme="transparent"
                version={platform.id}
              />
              <span className="">{platform.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Quick Search Section - Compact */}
      <div className="relative group">
        <Search className={`absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 transition-all duration-300 ${
          theme === 'dark' ? 'text-white/20 group-focus-within:text-blue-500' : 'text-gray-400 group-focus-within:text-blue-600'
        }`} />
        <input 
          type="text"
          placeholder="SEARCH SERVICES..."
          className={`w-full text-base font-black uppercase tracking-[0.2em] rounded-xl py-3 pl-10 pr-10 focus:outline-none transition-all border ${
            theme === 'dark' 
              ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10 focus:border-blue-500/50' 
              : 'bg-white border-gray-100 text-gray-900 shadow-sm placeholder:text-gray-400 focus:border-blue-500/50'
          }`}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
          {searchQuery && (
            <button 
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearchQuery('');
                triggerHaptic('light');
              }}
            className={`absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full transition-all ${
              theme === 'dark' ? 'hover:bg-white/10 text-white/40' : 'hover:bg-gray-100 text-gray-400'
            }`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Search Results Dropdown - Compact */}
        {searchQuery.length >= 2 && (
          <div className={`absolute top-full left-0 right-0 mt-2 rounded-xl border shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50 ${
            theme === 'dark' ? 'bg-[#111] border-white/10' : 'bg-white border-gray-100'
          }`}>
            <div 
              className="max-h-[300px] overflow-y-auto no-scrollbar py-1 overscroll-contain touch-pan-y"
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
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
                    className={`w-full flex items-center gap-3 px-4 py-3 transition-all relative group/item ${
                      theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-gray-50'
                    }`}
                  >
                    <ServiceIcon 
                      icon={getServiceIcon(service)} 
                      name={service.name}
                      size="sm"
                      theme={theme}
                      version={service.id}
                    />
                    <div className="flex-1 text-left min-w-0 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className={`text-[10px] font-black uppercase tracking-tight flex-1 ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}>{service.name}</p>
                        {(() => {
                          const health = getDisplayHealth(service);
                          return (
                            <div className="flex items-center gap-1 flex-shrink-0 bg-black/20 px-1.5 py-0.5 rounded-full">
                              <span className={`w-1 h-1 rounded-full ${
                                health.color === 'green' ? 'bg-green-500' :
                                health.color === 'amber' ? 'bg-amber-500' :
                                health.color === 'blue' ? 'bg-blue-500' : 'bg-red-500'
                              }`} />
                              <span className={`text-[10px] font-semibold uppercase tracking-widest ${
                                health.color === 'green' ? 'text-green-500' :
                                health.color === 'amber' ? 'text-amber-500' :
                                health.color === 'blue' ? 'text-blue-500' : 'text-red-500'
                              }`}>{health.label}</span>
                            </div>
                          );
                        })()}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[8px] font-black uppercase tracking-widest ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'}`}>
                          {(() => {
                            const price = getPrice(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100)), 'USD');
                            return `${formatPrice(price.amount, price.currency)} / 1K`;
                          })()}
                        </span>
                        {(service.has_refill || service.has_cancel) && (
                          <div className="flex items-center gap-1">
                            {service.has_refill && <div className="text-[9px] font-semibold px-1 rounded border border-blue-500/30 text-blue-500/80 bg-blue-500/5">R</div>}
                            {service.has_cancel && <div className="text-[9px] font-semibold px-1 rounded border border-purple-500/30 text-purple-500/80 bg-purple-500/5">C</div>}
                          </div>
                        )}
                        <button 
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            toggleFavorite(service.id);
                          }}
                          className={`p-2.5 rounded-xl transition-all active:scale-75 ${
                            favorites.includes(service.id) 
                              ? 'bg-red-500/20 text-red-500' 
                              : 'bg-white/5 text-foreground/20 hover:text-red-500/40'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${favorites.includes(service.id) ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-blue-500 opacity-0 group-hover/item:opacity-100 transition-opacity" />
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Selectors Section - Modernized Dropdowns */}
      <div className="grid grid-cols-1 gap-3">
        {/* Category Selector */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 px-1">
            <div className={`w-1 h-3 rounded-full ${theme === 'dark' ? 'bg-blue-500' : 'bg-blue-600'}`} />
            <label className={`text-[9px] font-black uppercase tracking-[0.2em] ${
              theme === 'dark' ? 'text-white/40' : 'text-gray-400'
            }`}>CHOOSE CATEGORY</label>
          </div>

          <div className="relative group">
            <Select
              value={selectedCategory || "all"}
              onValueChange={(val) => {
                setSelectedCategory(val === "all" ? null : val);
                setSelectedService(null);
                triggerHaptic('selection');
              }}
            >
              <SelectTrigger className={cn(
                "h-14 transition-all duration-300 rounded-2xl",
                theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/80 hover:bg-white/[0.08] hover:border-white/10' 
                  : 'bg-white border-gray-100 text-gray-900 shadow-sm hover:border-blue-500/30'
              )}>
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${
                    theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'
                  }`}>
                    <Plus className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col items-start gap-0.5">
                    <span className={`text-[10px] font-semibold uppercase tracking-[0.2em] opacity-40`}>Category</span>
                    <span className="text-[10px] font-black uppercase tracking-widest">
                      <SelectValue placeholder="ALL CATEGORIES" />
                    </span>
                  </div>
                </div>
              </SelectTrigger>
              <SelectContent className={`rounded-2xl border-white/5 shadow-2xl p-1 max-h-[40vh] w-[var(--radix-select-trigger-width)] ${
                theme === 'dark' ? 'bg-[#111]' : 'bg-white'
              }`}>
                <SelectItem value="all" className="rounded-xl py-3 focus:bg-blue-600 focus:text-white">
                  <span className="text-[9px] font-black uppercase tracking-widest">ALL CATEGORIES</span>
                </SelectItem>
                <SelectItem value="Favorites" className="rounded-xl py-3 focus:bg-blue-600 focus:text-white">
                  <span className="text-[9px] font-black uppercase tracking-widest">⭐ FAVORITES</span>
                </SelectItem>
                {(() => {
                  const filteredCats = (dbCategories || []).filter(cat => 
                    (cat.is_active !== false) && 
                    (!selectedPlatformId || String(cat.platform_id) === String(selectedPlatformId))
                  );
                  return filteredCats
                    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
                    .map(cat => (
                      <SelectItem key={cat.id} value={cat.id.toString()} className="rounded-xl py-3 focus:bg-blue-600 focus:text-white">
                        <span className="text-[9px] font-black uppercase tracking-widest">{cat.name}</span>
                      </SelectItem>
                    ));
                })()}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Service Selector */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 px-1">
            <div className={`w-1 h-3 rounded-full ${theme === 'dark' ? 'bg-blue-500' : 'bg-blue-600'}`} />
            <label className={`text-[9px] font-black uppercase tracking-[0.2em] ${
              theme === 'dark' ? 'text-white/40' : 'text-gray-400'
            }`}>CHOOSE SERVICE</label>
          </div>

          <div className="relative group">
            <Select
              value={selectedService?.id?.toString() || ""}
              onValueChange={(val) => {
                const service = services.find(s => s.id.toString() === val);
                if (service) {
                  setSelectedService(service);
                  triggerHaptic('selection');
                }
              }}
            >
              <SelectTrigger className={cn(
                "h-auto min-h-[4.5rem] transition-all duration-300 rounded-2xl py-3",
                theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/80 hover:bg-white/[0.08] hover:border-white/10' 
                  : 'bg-white border-gray-100 text-gray-900 shadow-sm hover:border-blue-500/30'
              )}>
                <div className="flex items-center gap-3 w-full">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors flex-shrink-0 ${
                    theme === 'dark' ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'
                  }`}>
                    <ServiceIcon 
                      service={selectedService} 
                      icon={selectedService ? undefined : '✨'}
                      name={selectedService?.name}
                      size="sm"
                      theme="transparent"
                      version={selectedService?.id}
                    />
                  </div>
                  <div className="flex-1 min-w-0 text-left flex flex-col gap-0.5">
                    <span className={`text-[10px] font-semibold uppercase tracking-[0.2em] opacity-40`}>Service</span>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-widest">
                        {selectedService ? selectedService.name : "SELECT SERVICE"}
                      </span>
                      {(() => {
                        const health = getDisplayHealth(selectedService);
                        return (
                          <div className={`flex items-center gap-1 flex-shrink-0 px-1.5 py-0.5 rounded-full border ${
                            health.color === 'green' ? 'bg-green-500/10 border-green-500/20' :
                            health.color === 'amber' ? 'bg-amber-500/10 border-amber-500/20' :
                            health.color === 'blue' ? 'bg-blue-500/10 border-blue-500/20' : 'bg-red-500/10 border-red-500/20'
                          }`}>
                            <div className={`w-1 h-1 rounded-full ${
                              health.color === 'green' ? 'bg-green-500' :
                              health.color === 'amber' ? 'bg-amber-500' :
                              health.color === 'blue' ? 'bg-blue-500' : 'bg-red-500'
                            }`} />
                            <span className={`text-[10px] font-semibold uppercase tracking-widest ${
                              health.color === 'green' ? 'text-green-500' :
                              health.color === 'amber' ? 'text-amber-500' :
                              health.color === 'blue' ? 'text-blue-500' : 'text-red-500'
                            }`}>{health.label}</span>
                          </div>
                        );
                      })()}
                    </div>
                    
                    {/* Refill & Cancel Indicators */}
                    <div className="flex items-center gap-2 mt-0.5">
                      {selectedService && (
                        <span className="text-[9px] font-black text-blue-500">
                          {(() => {
                            const price = getPrice(selectedService.rate_per_1000_base * (1 + (getEffectiveMarkup(selectedService) / 100)), 'USD');
                            return `${formatPrice(price.amount, price.currency)} / 1K`;
                          })()}
                        </span>
                      )}
                      {selectedService && (selectedService.has_refill || selectedService.has_cancel) && (
                        <div className="flex items-center gap-1">
                          {selectedService.has_refill && (
                            <div className={`px-1 rounded border text-[9px] font-semibold uppercase tracking-widest ${
                              theme === 'dark' ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' : 'bg-blue-50 border-blue-100 text-blue-600'
                            }`}>R</div>
                          )}
                          {selectedService.has_cancel && (
                            <div className={`px-1 rounded border text-[9px] font-semibold uppercase tracking-widest ${
                              theme === 'dark' ? 'bg-purple-500/10 border-purple-500/20 text-purple-400' : 'bg-purple-50 border-purple-100 text-purple-600'
                            }`}>C</div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </SelectTrigger>
              <SelectContent className={`rounded-2xl border-white/5 shadow-2xl p-1 max-h-[400px] w-[var(--radix-select-trigger-width)] ${
                theme === 'dark' ? 'bg-[#111]' : 'bg-white'
              }`}>
                {(() => {
                  const filtered = sortedServices;
                  if (filtered.length === 0) {
                    return <div className={`p-4 text-center text-[10px] font-black uppercase tracking-widest ${
                      theme === 'dark' ? 'text-white/20' : 'text-gray-300'
                    }`}>No Services Found</div>;
                  }

                  return filtered.map(service => (
                    <SelectItem 
                      key={service.id} 
                      value={service.id.toString()}
                      textValue={service.name}
                      className="rounded-xl py-3 px-2 focus:bg-blue-600 focus:text-white"
                    >
                      <div className="flex items-center gap-3 w-full">
                        <div className="flex-shrink-0">
                          <ServiceIcon 
                      service={service} 
                      name={service.name}
                      size="sm"
                      theme="transparent"
                      version={service.id}
                    />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[10px] font-black uppercase tracking-tight leading-tight flex-1">
                              {service.name}
                            </span>
                            {(() => {
                              const health = getDisplayHealth(service);
                              return (
                                <div className={`flex items-center gap-1 flex-shrink-0 px-1.5 py-0.5 rounded-full border ${
                                  health.color === 'green' ? 'bg-green-500/10 border-green-500/20' :
                                  health.color === 'amber' ? 'bg-amber-500/10 border-amber-500/20' :
                                  health.color === 'blue' ? 'bg-blue-500/10 border-blue-500/20' : 'bg-red-500/10 border-red-500/20'
                                }`}>
                                  <div className={`w-1 h-1 rounded-full ${
                                    health.color === 'green' ? 'bg-green-500 shadow-[0_0_4px_rgba(34,197,94,0.5)]' :
                                    health.color === 'amber' ? 'bg-amber-500 shadow-[0_0_4px_rgba(245,158,11,0.5)]' :
                                    health.color === 'blue' ? 'bg-blue-500 shadow-[0_0_4px_rgba(59,130,246,0.5)]' : 'bg-red-500 shadow-[0_0_4px_rgba(239,68,68,0.5)]'
                                  }`} />
                                  <span className={`text-[10px] font-semibold uppercase tracking-widest ${
                                    health.color === 'green' ? 'text-green-500' :
                                    health.color === 'amber' ? 'text-amber-500' :
                                    health.color === 'blue' ? 'text-blue-500' : 'text-red-500'
                                  }`}>{health.label}</span>
                                </div>
                              );
                            })()}
                          </div>

                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <span className="text-[9px] font-black text-blue-500 flex items-center gap-1">
                                {(() => {
                                  const price = getPrice(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100)), 'USD');
                                  return (
                                    <>
                                      <span>{formatPrice(price.amount, price.currency)}</span>
                                      <span className="text-[10px] opacity-40">/ 1K</span>
                                    </>
                                  );
                                })()}
                              </span>
                              
                              {/* Refill & Cancel Icons for List */}
                              {(service.has_refill || service.has_cancel) && (
                                <div className="flex items-center gap-1">
                              {service.has_refill && (
                                <div className="text-[10px] font-semibold px-1 rounded border border-blue-500/30 text-blue-500/80 bg-blue-500/5" title="Refill Available">R</div>
                              )}
                              {service.has_cancel && (
                                <div className="text-[10px] font-semibold px-1 rounded border border-purple-500/30 text-purple-500/80 bg-purple-500/5" title="Cancel Available">C</div>
                              )}
                            </div>
                          )}
                          
                          <button 
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              toggleFavorite(service.id);
                            }}
                            className={`p-2.5 rounded-xl transition-all active:scale-75 ${
                              favorites.includes(service.id) 
                                ? 'bg-red-500/20 text-red-500 shadow-[0_0_10px_rgba(239,68,68,0.2)]' 
                                : 'bg-white/5 text-foreground/20 hover:text-red-500/40'
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${favorites.includes(service.id) ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                        
                        <span className="text-[10px] font-semibold uppercase opacity-20 tracking-widest">
                          #{service.id}
                        </span>
                      </div>
                        </div>
                      </div>
                    </SelectItem>
                  ));
                })()}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Order Form or Details - Compact */}
      {selectedService && (
        <div className={`p-3 rounded-xl border space-y-3 animate-in zoom-in-95 duration-300 relative ${
          theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100 shadow-sm'
        }`}>
          {/* Service Header - Compact */}
          <div className="flex items-start gap-2">
            <ServiceIcon 
              service={selectedService} 
              name={selectedService.name}
              size="sm"
              theme={theme}
              version={selectedService.id}
            />
            <div className="space-y-0.5 flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="px-1 py-0.5 rounded-md text-[10px] font-semibold bg-blue-500/10 text-blue-500 uppercase tracking-widest">
                  {(() => {
                    const pId = selectedService.platform_id || selectedService.platforms?.id;
                    const dbPlat = dbPlatforms.find(p => String(p.id) === String(pId));
                    return dbPlat?.name || selectedService.platforms?.name || 'Service';
                  })()}
                </span>
                <span className={`text-[10px] font-semibold uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>ID: {selectedService.id}</span>
                
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite(selectedService.id);
                  }}
                  className={`ml-1 p-2 rounded-xl transition-all active:scale-75 ${
                    favorites.includes(selectedService.id) 
                      ? 'bg-red-500/20 text-red-500 shadow-[0_0_10px_rgba(239,68,68,0.2)]' 
                      : 'bg-white/5 text-white/20 hover:text-red-500/40'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${favorites.includes(selectedService.id) ? 'fill-current' : ''}`} />
                </button>

                {(() => {
                  const health = getDisplayHealth(selectedService);
                  return (
                    <div className="flex items-center gap-1 ml-auto">
                      <span className={`w-1 h-1 rounded-full ${
                        health.color === 'green' ? 'bg-green-500 shadow-[0_0_4px_rgba(34,197,94,0.4)]' :
                        health.color === 'amber' ? 'bg-amber-500 shadow-[0_0_4px_rgba(245,158,11,0.4)]' :
                        health.color === 'blue' ? 'bg-blue-500 shadow-[0_0_4px_rgba(59,130,246,0.4)]' : 'bg-red-500 shadow-[0_0_4px_rgba(239,68,68,0.4)]'
                      }`} />
                      <span className={`text-[10px] font-semibold uppercase tracking-widest ${
                        health.color === 'green' ? 'text-green-500' :
                        health.color === 'amber' ? 'text-amber-500' :
                        health.color === 'blue' ? 'text-blue-500' : 'text-red-500'
                      } opacity-80`}>{health.label}</span>
                    </div>
                  );
                })()}
              </div>
              <h4 className={`text-[10px] font-black uppercase tracking-tight leading-tight ${
                theme === 'dark' ? 'text-white' : 'text-gray-900'
              }`}>{selectedService.name}</h4>
            </div>
          </div>

          {/* Quick Stats Grid - Compact */}
          <div className="grid grid-cols-3 gap-1.5">
            <div className={`p-2 rounded-lg border flex flex-col items-center justify-center text-center transition-all ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'}`}>
              <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest mb-0.5">Price</span>
              <span className={`text-[8px] font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                {(() => {
                  const price = getPrice(selectedService.rate_per_1000_base * (1 + (getEffectiveMarkup(selectedService) / 100)), 'USD');
                  return formatPrice(price.amount, price.currency);
                })()}
              </span>
            </div>
            <div className={`p-2 rounded-lg border flex flex-col items-center justify-center text-center transition-all ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'}`}>
              <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest mb-0.5">Min/Max</span>
              <span className={`text-[8px] font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                {selectedService.min_qty.toLocaleString()}
              </span>
            </div>
            <div className={`p-2 rounded-lg border flex flex-col items-center justify-center text-center transition-all ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'}`}>
              <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest mb-0.5">Speed</span>
              <span className={`text-[8px] font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{selectedService.eta_hint || 'Instant'}</span>
            </div>
          </div>

          {/* Description Toggle - Compact */}
          <div className="space-y-1.5">
            <button 
              onClick={() => {
                setShowDescription(!showDescription);
                triggerHaptic('light');
              }}
              className={`w-full flex items-center justify-between p-2 rounded-lg border transition-all ${
                theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-100'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Info className="w-2.5 h-2.5 text-blue-500" />
                <span className="text-[10px] font-semibold text-blue-500 uppercase tracking-widest">Service Description</span>
              </div>
              <ChevronDown className={`w-2.5 h-2.5 text-blue-500 transition-transform duration-300 ${showDescription ? 'rotate-180' : ''}`} />
            </button>
            
            {showDescription && (
              <div className={`p-2 rounded-lg border animate-in slide-in-from-top-2 duration-300 ${
                theme === 'dark' ? 'bg-white/5 border-white/5 text-white/60' : 'bg-white border-gray-100 text-gray-600'
              }`}>
                <p className="text-[8px] leading-relaxed font-medium whitespace-pre-wrap">
                  {selectedService.description || "Premium quality growth service with high retention and fast delivery."}
                </p>
              </div>
            )}
          </div>

          <div className={`space-y-3 pt-3 border-t ${theme === 'dark' ? 'border-white/5' : 'border-gray-100'}`}>
            {renderDynamicFields()}

            {/* Order Summary Card - Compact */}
            <div className={`p-3 rounded-xl space-y-2 relative overflow-hidden transition-all ${
              theme === 'dark' ? 'bg-blue-600/10 border border-blue-500/20' : 'bg-blue-50 border border-blue-100'
            }`}>
              <div className="absolute top-0 right-0 p-2 opacity-5">
                <Zap className="w-8 h-8 text-blue-500" />
              </div>
              
              <div className="flex justify-between items-center relative z-10">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[8px] font-black text-blue-500 uppercase tracking-widest block">Total Amount</span>
                    {(() => {
                      const health = getDisplayHealth(selectedService);
                      return (
                        <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full border ${
                          theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-blue-100/50 border-blue-200/50'
                        }`}>
                          <span className={`w-1 h-1 rounded-full ${
                            health.color === 'green' ? 'bg-green-500 shadow-[0_0_4px_rgba(34,197,94,0.4)]' :
                            health.color === 'amber' ? 'bg-amber-500 shadow-[0_0_4px_rgba(245,158,11,0.4)]' :
                            health.color === 'blue' ? 'bg-blue-500 shadow-[0_0_4px_rgba(59,130,246,0.4)]' : 'bg-red-500 shadow-[0_0_4px_rgba(239,68,68,0.4)]'
                          }`} />
                          <span className={`text-[10px] font-semibold uppercase tracking-widest ${
                            health.color === 'green' ? 'text-green-500' :
                            health.color === 'amber' ? 'text-amber-500' :
                            health.color === 'blue' ? 'text-blue-500' : 'text-red-500'
                          } opacity-80`}>{health.label}</span>
                        </div>
                      );
                    })()}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>
                      {(() => {
                        const price = getPrice(Number(user?.balance) || 0, 'USD', false);
                        return `Balance: ${formatPrice(price.amount, price.currency, true)}`;
                      })()}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="flex items-baseline justify-end gap-1.5">
                    <span className={`text-xl font-black block tracking-tight ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                      {(() => {
                        const price = getPrice(calculatedCost, 'USD', true);
                        return formatPrice(price.amount, price.currency);
                      })()}
                    </span>
                    {appliedPromo && (
                      <span className="text-[9px] font-black text-green-500 line-through opacity-50">
                        {(() => {
                          const basePrice = appliedPromo.type === 'percent'
                            ? calculatedCost / (1 - (appliedPromo.discount_value / 100))
                            : calculatedCost + appliedPromo.discount_value;
                          const price = getPrice(basePrice, 'USD', true);
                          return formatPrice(price.amount, price.currency);
                        })()}
                      </span>
                    )}
                  </div>
                  {calculatedCost > 0 && (
                    <span className="text-[10px] font-bold text-blue-500/60 uppercase tracking-widest">
                      {(() => {
                        const unitCostUSD = calculatedCost / (
                          (selectedService.type || '').toLowerCase().includes('comments') 
                            ? (orderFormData.details?.comments?.split('\n').filter((c: any) => c.trim()).length || 1)
                            : (orderFormData.quantity || 1)
                        );
                        const price = getPrice(unitCostUSD, 'USD', true);
                        return formatPrice(price.amount, price.currency);
                      })()} / unit
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {validationError && (
                <div className={`flex items-center gap-2 px-3 py-2 rounded-lg animate-in fade-in slide-in-from-top-1 duration-300 border ${
                  theme === 'dark' ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-red-50 border-red-100 text-red-600'
                }`}>
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span className="text-[8px] font-black uppercase tracking-widest leading-tight">{validationError}</span>
                </div>
              )}

              {!hasEnoughBalance && calculatedCost > 0 && (
                <div className={`flex items-center gap-2 px-3 py-2 rounded-lg animate-in fade-in slide-in-from-top-1 duration-300 border ${
                  theme === 'dark' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-amber-50 border-amber-100 text-amber-600'
                }`}>
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span className="text-[8px] font-black uppercase tracking-widest leading-tight">
                    Insufficient Balance. Need {formatPrice(costInUserCurrency, user?.currency || 'USD')}
                  </span>
                </div>
              )}

              {/* Terms Consent Checkbox - Only show if not already accepted */}
              {!user?.terms_accepted && (
                <div className="flex items-start gap-2.5 px-1 py-1 animate-in fade-in slide-in-from-bottom-2 duration-500">
                  <button 
                    type="button"
                    role="checkbox"
                    aria-checked={termsAccepted}
                    aria-label="I agree to the Terms of Service and Privacy Policy"
                    className={`relative w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all cursor-pointer before:absolute before:-inset-2 before:content-[''] ${
                      termsAccepted 
                        ? 'bg-blue-600 border-blue-600' 
                        : theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
                    }`}
                    onClick={() => {
                      setTermsAccepted(!termsAccepted);
                      triggerHaptic('selection');
                    }}
                  >
                    {termsAccepted && <Zap className="w-2.5 h-2.5 text-white fill-current" />}
                  </button>
                  <p className={`text-[8px] font-medium leading-tight ${theme === 'dark' ? 'text-white/40' : 'text-gray-500'}`}>
                    I agree that using this service constitutes acceptance of the{" "}
                    <a href="/terms" target="_blank" className="text-blue-500 hover:underline">Terms of Service</a>{" "}
                    and{" "}
                    <a href="/privacy" target="_blank" className="text-blue-500 hover:underline">Privacy Policy</a>.
                  </p>
                </div>
              )}

              <button
                onClick={() => handlePlaceOrder()}
                disabled={!canPlaceOrder || isOrdering}
                className={`w-full py-2.5 rounded-xl font-black text-[9px] uppercase tracking-widest transition-all flex items-center justify-center gap-2 relative overflow-hidden active:scale-[0.98] ${
                  !canPlaceOrder || isOrdering
                    ? (theme === 'dark' ? 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5' : 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200')
                    : 'bg-blue-600 text-white shadow-lg shadow-blue-500/20 hover:bg-blue-700 active:shadow-inner'
                }`}
              >
                {isOrdering ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span className="relative z-10">Processing...</span>
                  </>
                ) : (
                  <>
                    <Zap className={`w-3 h-3 ${canPlaceOrder ? 'animate-pulse' : ''}`} />
                    <span className="relative z-10">Place Order</span>
                  </>
                )}
              </button>

              <button
                onClick={() => {
                  setSelectedService(null);
                  setShowDescription(false);
                  triggerHaptic('light');
                }}
                className={`w-full py-1.5 rounded-lg font-semibold text-[10px] uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 active:scale-[0.98] border group ${
                  theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white/30 hover:text-white/50' 
                    : 'bg-gray-50 border-gray-100 text-gray-400 hover:bg-gray-100 shadow-sm'
                }`}
              >
                <ArrowLeft className="w-2 h-2 transition-transform group-hover:-translate-x-0.5" />
                <span>Change Service</span>
              </button>

              <div className="flex items-center justify-center gap-1 py-0.5">
                <ShieldCheck className={`w-2 h-2 ${theme === 'dark' ? 'text-white/40' : 'text-gray-300'}`} />
              <span className={`text-[10px] font-semibold uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-gray-300'}`}>
                100% Safe & Organic
              </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
