import React, { useState } from 'react';
import { Search, Heart, X, Plus, ChevronDown, ChevronUp } from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { getServiceIcon, getPlatformIcon, getEffectiveMarkup, formatPrice } from '../../utils';

interface ServicesTabProps {
  theme: 'dark' | 'light';
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  showFavoritesOnly: boolean;
  setShowFavoritesOnly: (show: boolean) => void;
  sortBy: 'default' | 'price_asc' | 'price_desc' | 'popularity' | 'speed';
  setSortBy: (sort: 'default' | 'price_asc' | 'price_desc' | 'popularity' | 'speed') => void;
  sortedServices: any[];
  selectedPlatformId: number | null;
  setSelectedPlatformId: (id: number | null) => void;
  selectedCategory: string | null;
  setSelectedCategory: (category: string | null) => void;
  dbPlatforms: any[];
  dbCategories: any[];
  favorites: number[];
  toggleFavorite: (id: number) => void;
  setSelectedService: (service: any) => void;
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
  getPrice: (amount: number, currency?: string) => { amount: number; currency: string };
  canSeeProviders: boolean;
  ServicesSkeleton: React.ComponentType<{ theme: 'dark' | 'light' }>;
  handleTabChange: (tab: string) => void;
}

export const ServicesTab: React.FC<ServicesTabProps> = ({
  theme,
  loading,
  searchQuery,
  setSearchQuery,
  showFavoritesOnly,
  setShowFavoritesOnly,
  sortBy,
  setSortBy,
  sortedServices,
  selectedPlatformId,
  setSelectedPlatformId,
  selectedCategory,
  setSelectedCategory,
  dbPlatforms,
  dbCategories,
  favorites,
  toggleFavorite,
  setSelectedService,
  triggerHaptic,
  getPrice,
  canSeeProviders,
  ServicesSkeleton,
  handleTabChange
}) => {
  const [expandedDescriptions, setExpandedDescriptions] = useState<Record<number, boolean>>({});

  const toggleDescription = (e: React.MouseEvent, serviceId: number) => {
    e.stopPropagation();
    setExpandedDescriptions(prev => ({
      ...prev,
      [serviceId]: !prev[serviceId]
    }));
    triggerHaptic('light');
  };

  if (loading) return <ServicesSkeleton theme={theme} />;

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Sticky Search & Sort */}
      <div className={`sticky top-16 z-30 -mx-4 px-4 sm:mx-0 sm:px-0 py-5 ${theme === 'dark' ? 'bg-[#050505]/80' : 'bg-[#F8FAFC]/80'} backdrop-blur-xl space-y-5 transition-all duration-300`}>
        <div className="flex items-center gap-4">
          <div className="relative group flex-1">
            <Search className={`absolute left-5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 transition-all duration-300 ${
              theme === 'dark' ? 'text-white/20 group-focus-within:text-blue-500 group-focus-within:scale-110' : 'text-gray-400 group-focus-within:text-blue-600 group-focus-within:scale-110'
            }`} />
            <input 
              type="text"
              placeholder="SEARCH SERVICES..."
              className={`w-full text-[11px] font-black uppercase tracking-[0.2em] rounded-[2rem] py-4.5 pl-14 pr-12 focus:outline-none transition-all border-2 ${
                theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10 focus:border-blue-500/50 focus:ring-8 focus:ring-blue-500/5' 
                  : 'bg-white border-gray-100 text-gray-900 shadow-lg shadow-blue-500/[0.02] placeholder:text-gray-400 focus:border-blue-500/50 focus:ring-8 focus:ring-blue-500/5'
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
                className={`absolute right-5 top-1/2 -translate-y-1/2 p-1.5 rounded-full transition-all ${
                  theme === 'dark' ? 'hover:bg-white/10 text-white/40' : 'hover:bg-gray-100 text-gray-400'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            onClick={() => {
              setShowFavoritesOnly(!showFavoritesOnly);
              triggerHaptic('selection');
            }}
            className={`w-14 h-14 rounded-[1.5rem] transition-all duration-500 border-2 flex items-center justify-center group relative overflow-hidden ${
              showFavoritesOnly 
                ? 'bg-red-500 border-red-500 text-white shadow-xl shadow-red-500/30' 
                : theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/20 hover:bg-white/10 hover:border-white/10' 
                  : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50 hover:border-gray-200'
            }`}
          >
            <Heart className={`w-5.5 h-5.5 transition-all duration-500 group-active:scale-75 ${showFavoritesOnly ? 'fill-current scale-110' : 'group-hover:scale-110'}`} />
          </button>
        </div>

        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <div className={`p-1.5 rounded-lg ${theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'}`}>
              <ChevronDown className={`w-3 h-3 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`} />
            </div>
            <select 
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as any);
                triggerHaptic('selection');
              }}
              className={`bg-transparent text-[10px] font-black uppercase tracking-[0.2em] border-none focus:ring-0 p-0 ${
                theme === 'dark' ? 'text-white/40 hover:text-white/60' : 'text-gray-400 hover:text-gray-600'
              } cursor-pointer transition-all duration-300`}
            >
              <option value="default">Sort: Default</option>
              <option value="price_asc">Sort: Price ↑</option>
              <option value="price_desc">Sort: Price ↓</option>
              <option value="popularity">Sort: Popularity</option>
              <option value="speed">Sort: Speed</option>
            </select>
          </div>
          <div className="flex items-center gap-3 bg-blue-500/5 px-4 py-2 rounded-full border border-blue-500/10">
            <span className={`w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.5)]`} />
            <span className={`text-[9px] font-black ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'} uppercase tracking-[0.2em]`}>
              {sortedServices.length} SERVICES
            </span>
          </div>
        </div>
      </div>

      {/* Platforms Grid */}
      <div className="space-y-5">
        <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-2 ${
          theme === 'dark' ? 'text-white/30' : 'text-gray-400'
        }`}>Choose Platform</label>
        
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4">
          <button
            onClick={() => {
              setSelectedPlatformId(null);
              setSelectedCategory(null);
              triggerHaptic('light');
            }}
            className={`flex flex-col items-center gap-3 p-5 rounded-[2rem] transition-all duration-500 border-2 active:scale-95 group relative overflow-hidden ${
              !selectedPlatformId 
                ? 'bg-blue-600 border-blue-500 text-white shadow-xl shadow-blue-600/30 ring-4 ring-blue-500/10' 
                : theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10 hover:border-white/10' 
                  : 'bg-white border-gray-100 text-gray-500 hover:bg-gray-50 hover:border-gray-200 shadow-sm'
            }`}
          >
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl transition-all duration-500 ${
              !selectedPlatformId ? 'bg-white/20 rotate-12 scale-110' : (theme === 'dark' ? 'bg-white/5' : 'bg-gray-50 group-hover:scale-110')
            }`}>
              🚀
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em]">All</span>
          </button>
          {[...(dbPlatforms || [])]
            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || (a.name || '').localeCompare(b.name || ''))
            .map(platform => (
            <button
              key={platform.id}
              onClick={() => {
                setSelectedPlatformId(platform.id);
                setSelectedCategory(null);
                triggerHaptic('light');
              }}
              className={`flex flex-col items-center gap-3 p-5 rounded-[2rem] transition-all duration-500 border-2 active:scale-95 relative overflow-hidden group ${
                selectedPlatformId === platform.id 
                  ? 'bg-blue-600 border-blue-500 text-white shadow-xl shadow-blue-600/30 ring-4 ring-blue-500/10' 
                  : theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10 hover:border-white/10' 
                    : 'bg-white border-gray-100 text-gray-500 hover:bg-gray-50 hover:border-gray-200 shadow-sm'
              }`}
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl transition-all duration-500 ${
                selectedPlatformId === platform.id ? 'bg-white/20 rotate-12 scale-110' : (theme === 'dark' ? 'bg-white/5 group-hover:bg-white/10' : 'bg-gray-50 group-hover:scale-110 group-hover:rotate-6')
              }`}>
                {platform.icon || getPlatformIcon(platform.name)}
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.2em] truncate w-full text-center">{platform.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Categories Pills */}
      {(selectedPlatformId || dbCategories.length > 0) && (
        <div className="space-y-5">
          <label className={`text-[10px] font-black uppercase tracking-[0.3em] px-2 ${
            theme === 'dark' ? 'text-white/30' : 'text-gray-400'
          }`}>Choose Category</label>
          
          <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
            <button
              onClick={() => {
                setSelectedCategory(null);
                triggerHaptic('light');
              }}
              className={`flex-shrink-0 px-8 py-4.5 rounded-2xl text-[11px] font-black uppercase tracking-[0.2em] transition-all duration-500 border-2 flex items-center gap-3 active:scale-95 group ${
                !selectedCategory 
                  ? 'bg-blue-600 border-blue-500 text-white shadow-xl shadow-blue-600/30 ring-4 ring-blue-500/10' 
                  : theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10 hover:border-white/10' 
                    : 'bg-white border-gray-100 text-gray-500 hover:bg-gray-50 hover:border-gray-200'
              }`}
            >
              <span className={`text-lg transition-transform duration-500 ${!selectedCategory ? 'rotate-12 scale-125' : 'group-hover:rotate-12'}`}>📂</span> All Categories
            </button>
            {[...(dbCategories || [])]
              .filter(cat => !selectedPlatformId || cat.platform_id === selectedPlatformId)
              .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || (a.name || '').localeCompare(b.name || ''))
              .map(cat => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSelectedCategory(cat.name);
                    triggerHaptic('light');
                  }}
                  className={`flex-shrink-0 px-8 py-4.5 rounded-2xl text-[11px] font-black uppercase tracking-[0.2em] transition-all duration-500 border-2 flex items-center gap-3 active:scale-95 group ${
                    selectedCategory === cat.name 
                      ? 'bg-blue-600 border-blue-500 text-white shadow-xl shadow-blue-600/30 ring-4 ring-blue-500/10' 
                      : theme === 'dark' 
                        ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10 hover:border-white/10' 
                        : 'bg-white border-gray-100 text-gray-500 hover:bg-gray-50 hover:border-gray-200'
                  }`}
                >
                  <span className={`text-lg transition-transform duration-500 ${selectedCategory === cat.name ? 'rotate-12 scale-125' : 'group-hover:rotate-12'}`}>
                    {cat.icon ? cat.icon : '📂'}
                  </span>
                  {cat.name}
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Enhanced Services Grid */}
      <div className="grid grid-cols-1 gap-4">
        {sortedServices.length === 0 ? (
          <div className={`py-20 text-center space-y-4 rounded-3xl border-2 border-dashed transition-all ${
            theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-100'
          }`}>
            <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto ${
              theme === 'dark' ? 'bg-white/5 text-white/10' : 'bg-white shadow-sm border border-gray-100 text-gray-200'
            }`}>
              <Search className="w-10 h-10" />
            </div>
            <div className="space-y-2">
              <p className={`text-sm font-black uppercase tracking-tight ${
                theme === 'dark' ? 'text-white' : 'text-gray-900'
              }`}>No Services Found</p>
              <p className={`text-[10px] font-bold uppercase tracking-widest ${
                theme === 'dark' ? 'text-white/20' : 'text-gray-400'
              }`}>Try a different search or category</p>
            </div>
            <button 
              onClick={() => {
                setSearchQuery(''); 
                setSelectedCategory(null);
                triggerHaptic('medium');
              }}
              className={`mt-4 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border-2 ${
                theme === 'dark' 
                  ? 'bg-blue-500 border-blue-400 text-white hover:bg-blue-600' 
                  : 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20 hover:scale-105'
              }`}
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
                handleTabChange('new-order');
                triggerHaptic('selection');
              }}
              className={`group relative p-7 rounded-[2.5rem] active:scale-[0.98] transition-all duration-500 cursor-pointer border-2 hover:scale-[1.01] animate-in fade-in zoom-in-95 duration-500 ${
                theme === 'dark' 
                  ? 'bg-white/5 border-white/5 hover:bg-white/[0.08] hover:border-white/10 hover:shadow-2xl hover:shadow-blue-500/10' 
                  : 'bg-white border-gray-100 hover:bg-gray-50 hover:border-blue-200 hover:shadow-2xl hover:shadow-blue-600/5'
              }`}
            >
              <div className="relative z-10 flex flex-col gap-6">
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1 min-w-0 space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-[0.15em] border-2 transition-colors duration-500 ${
                        theme === 'dark' ? 'bg-blue-500/10 border-blue-500/20 text-blue-400 group-hover:bg-blue-500/20' : 'bg-blue-50 border-blue-100 text-blue-600 group-hover:bg-blue-100/50'
                      }`}>
                        {service.categories?.name || service.category || 'General'}
                      </div>
                      
                      {service.eta_hint && (
                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border-2 transition-all duration-500 ${
                          theme === 'dark' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-green-50 border-green-100 text-green-600'
                        }`}>
                          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.5)]"></div>
                          <span className="text-[9px] font-black uppercase tracking-[0.15em]">{service.eta_hint}</span>
                        </div>
                      )}

                      {/* Health Status */}
                      {service.health_status && service.health_status !== 'Unknown' && (
                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border-2 shadow-sm transition-all duration-500 group/health relative ${
                          service.health_status === 'Good' 
                            ? (theme === 'dark' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-emerald-50 border-emerald-100 text-emerald-600')
                            : service.health_status === 'Fair'
                            ? (theme === 'dark' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-amber-50 border-amber-100 text-amber-600')
                            : (theme === 'dark' ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-red-50 border-red-100 text-red-600')
                        }`}>
                          <div className={`w-2 h-2 rounded-full transition-all duration-500 ${
                            service.health_status === 'Good' 
                              ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.6)] animate-pulse' 
                              : service.health_status === 'Fair' 
                              ? 'bg-amber-500' 
                              : 'bg-red-500 animate-ping'
                          }`} />
                          <span className="text-[9px] font-black uppercase tracking-[0.15em]">{service.health_status}</span>
                          
                          {/* Simple Tooltip on Hover */}
                          <div className={`absolute -top-10 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest opacity-0 group-hover/health:opacity-100 transition-all duration-300 pointer-events-none whitespace-nowrap z-20 shadow-xl ${
                            theme === 'dark' ? 'bg-white text-black' : 'bg-black text-white'
                          }`}>
                            {service.health_status === 'Good' ? 'Service is stable' : service.health_status === 'Fair' ? 'Minor delays expected' : 'High failure rate'}
                            <div className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 ${
                              theme === 'dark' ? 'bg-white' : 'bg-black'
                            }`} />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-4">
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl transition-all duration-500 shadow-inner group-hover:scale-110 group-hover:rotate-6 ${
                        theme === 'dark' ? 'bg-white/5 border border-white/5' : 'bg-gray-50 border border-gray-100'
                      }`}>
                        {getServiceIcon(service)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className={`font-black text-lg leading-tight group-hover:text-blue-500 transition-all duration-300 truncate ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}>{service.name}</h3>
                        <div className="flex items-center gap-3 mt-1.5">
                          <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-md ${theme === 'dark' ? 'bg-white/5 text-white/30' : 'bg-gray-100 text-gray-400'}`}>ID: {service.id}</span>
                          <div className={`w-1.5 h-1.5 rounded-full ${theme === 'dark' ? 'bg-white/10' : 'bg-gray-200'}`} />
                          <span className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-white/30' : 'text-gray-400'}`}>Min: <span className="font-black text-blue-500">{service.min_qty.toLocaleString()}</span></span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-4">
                    <div className="text-right">
                      <div className={`text-xl font-black tracking-tight transition-all duration-500 group-hover:scale-110 group-hover:text-blue-500 ${theme === 'dark' ? 'text-white' : 'text-blue-600'}`}>
                        {(() => {
                          const price = getPrice(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100)));
                          return formatPrice(price.amount, price.currency);
                        })()}
                      </div>
                      <div className={`text-[9px] font-black uppercase tracking-[0.3em] mt-1 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>PER 1000</div>
                    </div>
                    
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(service.id);
                      }}
                      className={`p-3 rounded-2xl border-2 transition-all duration-500 active:scale-75 ${
                        favorites.includes(service.id)
                          ? 'bg-red-500 border-red-500 text-white shadow-xl shadow-red-500/40 scale-110'
                          : theme === 'dark' ? 'bg-white/5 border-white/5 text-white/20 hover:text-red-400 hover:border-red-400/30 hover:scale-110' : 'bg-white border-gray-100 text-gray-300 hover:text-red-500 hover:border-red-200 shadow-sm hover:scale-110'
                      }`}
                    >
                      <Heart size={18} className={favorites.includes(service.id) ? 'fill-current' : ''} />
                    </button>
                  </div>
                </div>

                {/* Service Features */}
                <div className={`flex flex-wrap items-center gap-3 pt-6 border-t-2 border-dashed transition-all duration-500 ${
                  theme === 'dark' ? 'border-white/5' : 'border-gray-100'
                }`}>
                  {service.has_refill && (
                    <div className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-[0.15em] border-2 transition-all duration-500 hover:scale-105 ${
                      theme === 'dark' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 group-hover:bg-emerald-500/20' : 'bg-emerald-50 border-emerald-100 text-emerald-600 group-hover:bg-emerald-100/50'
                    }`}>REFILL</div>
                  )}
                  {service.has_drip && (
                    <div className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-[0.15em] border-2 transition-all duration-500 hover:scale-105 ${
                      theme === 'dark' ? 'bg-blue-500/10 border-blue-500/20 text-blue-400 group-hover:bg-blue-500/20' : 'bg-blue-50 border-blue-100 text-blue-600 group-hover:bg-blue-100/50'
                    }`}>DRIP-FEED</div>
                  )}
                  {service.cancel && (
                    <div className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-[0.15em] border-2 transition-all duration-500 hover:scale-105 ${
                      theme === 'dark' ? 'bg-red-500/10 border-red-500/20 text-red-400 group-hover:bg-red-500/20' : 'bg-red-50 border-red-100 text-red-600 group-hover:bg-red-100/50'
                    }`}>CANCELABLE</div>
                  )}
                  
                  {service.description && (
                    <button
                      onClick={(e) => toggleDescription(e, service.id)}
                      className={`ml-auto flex items-center gap-2 px-4 py-2 rounded-2xl text-[9px] font-black uppercase tracking-[0.15em] transition-all duration-500 group/btn border-2 ${
                        expandedDescriptions[service.id]
                          ? (theme === 'dark' ? 'bg-blue-500 border-blue-400 text-white shadow-lg shadow-blue-500/20' : 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20')
                          : (theme === 'dark' ? 'text-white/30 border-white/5 hover:text-white/60 hover:bg-white/5 hover:border-white/10' : 'text-gray-400 border-gray-100 hover:text-gray-600 hover:bg-gray-100 hover:border-gray-200')
                      }`}
                    >
                      {expandedDescriptions[service.id] ? 'Hide Info' : 'Details'}
                      <div className={`transition-transform duration-500 ${expandedDescriptions[service.id] ? 'rotate-180' : 'group-hover/btn:translate-y-0.5'}`}>
                        <ChevronDown size={12} />
                      </div>
                    </button>
                  )}
                </div>

                {expandedDescriptions[service.id] && service.description && (
                  <div className={`mt-2 p-7 rounded-[2rem] text-[11px] font-medium leading-relaxed animate-in slide-in-from-top-4 fade-in duration-500 border-2 relative overflow-hidden ${
                    theme === 'dark' 
                      ? 'bg-white/[0.03] border-white/5 text-white/70' 
                      : 'bg-gray-50/50 border-gray-100 text-gray-600 shadow-inner'
                  }`}>
                    {/* Subtle background decoration */}
                    <div className="absolute top-0 right-0 p-8 opacity-[0.03] pointer-events-none">
                      <Search size={80} />
                    </div>
                    
                    <div className="flex items-center gap-3 mb-5">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                        theme === 'dark' ? 'bg-white/5 text-blue-400' : 'bg-white text-blue-600 shadow-sm'
                      }`}>
                        <Search size={14} />
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60">Service Information</span>
                    </div>
                    <div 
                      className="prose prose-sm prose-invert max-w-none prose-p:my-2 prose-strong:text-blue-500 prose-strong:font-black prose-ul:my-4 prose-li:my-1" 
                      dangerouslySetInnerHTML={{ __html: service.description }} 
                    />
                  </div>
                )}
              </div>
            </div>
          ))
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
