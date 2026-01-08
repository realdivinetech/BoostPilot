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

      {/* Platforms Grid - Modern Horizontal Scroll */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <div className={`w-1 h-4 rounded-full ${theme === 'dark' ? 'bg-blue-500' : 'bg-blue-600'}`} />
            <label className={`text-[11px] font-black uppercase tracking-[0.3em] ${
              theme === 'dark' ? 'text-white/40' : 'text-gray-500'
            }`}>Platforms</label>
          </div>
          <div className={`h-[1px] flex-1 ml-6 ${theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'}`} />
        </div>
        
        <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
          <button
            onClick={() => {
              setSelectedPlatformId(null);
              setSelectedCategory(null);
              triggerHaptic('light');
            }}
            className={`flex-shrink-0 flex flex-col items-center gap-3 p-4 min-w-[100px] rounded-[2.5rem] transition-all duration-500 border-2 active:scale-95 group relative overflow-hidden ${
              !selectedPlatformId 
                ? 'bg-blue-600 border-blue-500 text-white shadow-xl shadow-blue-600/30' 
                : theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                  : 'bg-white border-gray-100 text-gray-500 hover:bg-gray-50 shadow-sm'
            }`}
          >
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl transition-all duration-500 ${
              !selectedPlatformId ? 'bg-white/20 rotate-12 scale-110' : (theme === 'dark' ? 'bg-white/5' : 'bg-gray-50')
            }`}>
              🚀
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em]">All</span>
            {!selectedPlatformId && (
              <div className="absolute top-0 right-0 w-8 h-8 bg-white/20 blur-xl rounded-full -mr-4 -mt-4" />
            )}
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
              className={`flex-shrink-0 flex flex-col items-center gap-3 p-4 min-w-[100px] rounded-[2.5rem] transition-all duration-500 border-2 active:scale-95 relative overflow-hidden group ${
                selectedPlatformId === platform.id 
                  ? 'bg-blue-600 border-blue-500 text-white shadow-xl shadow-blue-600/30' 
                  : theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                    : 'bg-white border-gray-100 text-gray-500 hover:bg-gray-50 shadow-sm'
              }`}
            >
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl transition-all duration-500 ${
                selectedPlatformId === platform.id ? 'bg-white/20 rotate-12 scale-110' : (theme === 'dark' ? 'bg-white/5' : 'bg-gray-50 group-hover:rotate-6 group-hover:scale-110')
              }`}>
                {platform.icon || getPlatformIcon(platform.name)}
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.2em] truncate w-full text-center">{platform.name}</span>
              {selectedPlatformId === platform.id && (
                <div className="absolute top-0 right-0 w-8 h-8 bg-white/20 blur-xl rounded-full -mr-4 -mt-4" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Categories Modern Pills */}
      {(selectedPlatformId || dbCategories.length > 0) && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-3">
              <div className={`w-1 h-4 rounded-full ${theme === 'dark' ? 'bg-blue-500' : 'bg-blue-600'}`} />
              <label className={`text-[11px] font-black uppercase tracking-[0.3em] ${
                theme === 'dark' ? 'text-white/40' : 'text-gray-500'
              }`}>Categories</label>
            </div>
            <div className={`h-[1px] flex-1 ml-6 ${theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'}`} />
          </div>
          
          <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
            <button
              onClick={() => {
                setSelectedCategory(null);
                triggerHaptic('light');
              }}
              className={`flex-shrink-0 px-8 py-4 rounded-[1.5rem] text-[10px] font-black uppercase tracking-[0.2em] transition-all duration-500 border-2 flex items-center gap-3 active:scale-95 ${
                !selectedCategory 
                  ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20 ring-4 ring-blue-500/10' 
                  : theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                    : 'bg-white border-gray-100 text-gray-500 hover:bg-gray-50'
              }`}
            >
              📂 All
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
                  className={`flex-shrink-0 px-8 py-4 rounded-[1.5rem] text-[10px] font-black uppercase tracking-[0.2em] transition-all duration-500 border-2 flex items-center gap-3 active:scale-95 ${
                    selectedCategory === cat.name 
                      ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20 ring-4 ring-blue-500/10' 
                      : theme === 'dark' 
                        ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                        : 'bg-white border-gray-100 text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  <span className="text-base">{cat.icon || '📂'}</span> {cat.name}
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Enhanced Services Grid */}
      <div className="grid grid-cols-1 gap-6">
        {sortedServices.length === 0 ? (
          <div className={`py-20 text-center space-y-4 rounded-[3rem] border-2 border-dashed transition-all ${
            theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-100'
          }`}>
            <div className={`w-24 h-24 rounded-full flex items-center justify-center mx-auto ${
              theme === 'dark' ? 'bg-white/5 text-white/10' : 'bg-white shadow-sm border border-gray-100 text-gray-200'
            }`}>
              <Search className="w-12 h-12" />
            </div>
            <div className="space-y-2">
              <p className={`text-base font-black uppercase tracking-tight ${
                theme === 'dark' ? 'text-white' : 'text-gray-900'
              }`}>No Services Found</p>
              <p className={`text-[11px] font-bold uppercase tracking-[0.2em] ${
                theme === 'dark' ? 'text-white/20' : 'text-gray-400'
              }`}>Try a different search or category</p>
            </div>
            <button 
              onClick={() => {
                setSearchQuery(''); 
                setSelectedCategory(null);
                triggerHaptic('medium');
              }}
              className={`mt-4 px-8 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all border-2 ${
                theme === 'dark' 
                  ? 'bg-blue-500 border-blue-400 text-white hover:bg-blue-600' 
                  : 'bg-blue-600 border-blue-500 text-white shadow-xl shadow-blue-600/20 hover:scale-105'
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
              className={`group relative p-8 rounded-[2.5rem] active:scale-[0.98] transition-all duration-500 cursor-pointer border-2 hover:scale-[1.01] animate-in fade-in zoom-in-95 duration-500 ${
                theme === 'dark' 
                  ? 'bg-[#111] border-white/5 hover:bg-[#151515] hover:border-blue-500/30 hover:shadow-[0_20px_50px_-20px_rgba(59,130,246,0.3)]' 
                  : 'bg-white border-gray-100 hover:bg-white hover:border-blue-200 hover:shadow-[0_20px_50px_-20px_rgba(59,130,246,0.15)]'
              }`}
            >
              <div className="relative z-10 flex flex-col gap-6">
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1 min-w-0 space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-[0.15em] border transition-all duration-500 ${
                        theme === 'dark' ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' : 'bg-blue-50 border-blue-100 text-blue-600'
                      }`}>
                        {service.categories?.name || service.category || 'General'}
                      </div>
                      
                      {service.eta_hint && (
                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all duration-500 ${
                          theme === 'dark' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-green-50 border-green-100 text-green-600'
                        }`}>
                          <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(34,197,94,0.5)]"></div>
                          <span className="text-[9px] font-black uppercase tracking-[0.15em]">{service.eta_hint}</span>
                        </div>
                      )}

                      {service.health_status && (
                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all duration-500 ${
                          service.health_status === 'Good' 
                            ? (theme === 'dark' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-emerald-50 border-emerald-100 text-emerald-600')
                            : (theme === 'dark' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-amber-50 border-amber-100 text-amber-600')
                        }`}>
                          <div className={`w-1.5 h-1.5 rounded-full ${
                            service.health_status === 'Good' ? 'bg-emerald-500' : 'bg-amber-500'
                          }`} />
                          <span className="text-[9px] font-black uppercase tracking-[0.15em]">{service.health_status}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-4">
                      <div className={`w-16 h-16 rounded-[1.25rem] flex items-center justify-center text-3xl transition-all duration-500 shadow-inner group-hover:scale-110 group-hover:rotate-6 ${
                        theme === 'dark' ? 'bg-white/5 border border-white/5' : 'bg-gray-50 border border-gray-100'
                      }`}>
                        {getServiceIcon(service)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className={`font-black text-lg leading-tight group-hover:text-blue-500 transition-all duration-300 truncate ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}>{service.name}</h3>
                        <div className="flex items-center gap-2 mt-2">
                          <span className={`text-[10px] font-black uppercase tracking-[0.2em] px-2 py-0.5 rounded-md ${theme === 'dark' ? 'bg-white/5 text-white/20' : 'bg-gray-100 text-gray-400'}`}>ID: {service.id}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="text-right flex flex-col items-end gap-3">
                    <div className={`px-6 py-4 rounded-[1.5rem] border-2 transition-all duration-500 group-hover:scale-105 group-hover:border-blue-500/30 ${
                      theme === 'dark' ? 'bg-white/5 border-white/5 text-white shadow-xl shadow-black/20' : 'bg-white border-gray-100 text-gray-900 shadow-xl shadow-blue-500/5'
                    }`}>
                      <div className="flex items-baseline gap-1 justify-end">
                        <span className="text-[11px] font-black opacity-40">{getPrice(0).currency}</span>
                        <span className="text-2xl font-black tracking-tighter">
                          {formatPrice(getPrice(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100))).amount, '').replace(/[A-Z\s]/g, '')}
                        </span>
                      </div>
                      <div className={`text-[9px] font-black uppercase tracking-[0.2em] text-center mt-1 ${
                        theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                      }`}>per 1k</div>
                    </div>
                    
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(service.id);
                      }}
                      className={`p-3.5 rounded-2xl transition-all duration-300 border-2 ${
                        favorites.includes(service.id)
                          ? 'bg-red-500 border-red-500 text-white shadow-xl shadow-red-500/30'
                          : theme === 'dark' ? 'bg-white/5 border-white/5 text-white/20 hover:text-red-500 hover:border-red-500/50 hover:bg-red-500/5' : 'bg-white border-gray-100 text-gray-300 hover:text-red-500 hover:border-red-500/30 shadow-sm hover:bg-red-50'
                      }`}
                    >
                      <Heart className={`w-5 h-5 transition-transform active:scale-75 ${favorites.includes(service.id) ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>

                {service.description && (
                  <div className={`p-5 rounded-[2rem] border transition-all duration-500 overflow-hidden ${
                    theme === 'dark' ? 'bg-white/[0.02] border-white/5' : 'bg-gray-50/50 border-gray-100'
                  }`}>
                    <div className="flex items-center justify-between relative z-10">
                      <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]`} />
                        <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${
                          theme === 'dark' ? 'text-white/30' : 'text-gray-400'
                        }`}>Service Intelligence</span>
                      </div>
                      <button 
                        onClick={(e) => toggleDescription(e, service.id)}
                        className={`text-[9px] font-black uppercase tracking-widest px-4 py-2 rounded-xl transition-all ${
                          theme === 'dark' ? 'bg-white/5 text-white/40 hover:bg-white/10' : 'bg-white text-gray-500 hover:bg-gray-100 shadow-md'
                        }`}
                      >
                        {expandedDescriptions[service.id] ? 'Minimize' : 'Explore Details'}
                      </button>
                    </div>
                    {expandedDescriptions[service.id] && (
                      <div className="mt-4 animate-in fade-in slide-in-from-top-2 duration-300 relative z-10">
                        <div className={`text-[11px] font-bold leading-relaxed prose prose-sm prose-invert max-w-none ${
                          theme === 'dark' ? 'text-white/50' : 'text-gray-600'
                        }`} dangerouslySetInnerHTML={{ __html: service.description }} />
                        
                        {/* Detailed Stats Grid inside Intelligence */}
                        <div className="grid grid-cols-2 gap-3 mt-6 pt-6 border-t border-white/5">
                          <div className={`p-3 rounded-2xl ${theme === 'dark' ? 'bg-white/5' : 'bg-white shadow-sm border border-gray-50'}`}>
                            <p className={`text-[8px] font-black uppercase tracking-widest mb-1 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>Speed</p>
                            <p className={`text-[10px] font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>Instant Start</p>
                          </div>
                          <div className={`p-3 rounded-2xl ${theme === 'dark' ? 'bg-white/5' : 'bg-gray-100/30'}`}>
                            <p className={`text-[8px] font-black uppercase tracking-widest mb-1 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>Refill</p>
                            <p className={`text-[10px] font-black ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>30 Days Auto</p>
                          </div>
                        </div>
                      </div>
                    )}
                    {/* Subtle background glow for the intelligence box */}
                    <div className={`absolute top-0 right-0 w-32 h-32 blur-3xl rounded-full -mr-16 -mt-16 transition-opacity duration-500 ${
                      expandedDescriptions[service.id] ? 'opacity-20' : 'opacity-0'
                    } ${theme === 'dark' ? 'bg-blue-500' : 'bg-blue-400'}`} />
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-6">
                    <div className="flex flex-col gap-1">
                      <span className={`text-[9px] font-black uppercase tracking-[0.2em] ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>Minimum</span>
                      <span className={`text-[12px] font-black ${theme === 'dark' ? 'text-white/70' : 'text-gray-800'}`}>{service.min_qty.toLocaleString()}</span>
                    </div>
                    <div className={`w-[2px] h-8 rounded-full ${theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'}`} />
                    <div className="flex flex-col gap-1">
                      <span className={`text-[9px] font-black uppercase tracking-[0.2em] ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>Maximum</span>
                      <span className={`text-[12px] font-black ${theme === 'dark' ? 'text-white/70' : 'text-gray-800'}`}>{service.max_qty.toLocaleString()}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <div className={`flex items-center gap-3 px-6 py-3.5 rounded-[1.5rem] transition-all duration-500 group-hover:scale-105 ${
                      theme === 'dark' ? 'bg-blue-600 text-white shadow-xl shadow-blue-600/20' : 'bg-blue-600 text-white shadow-xl shadow-blue-600/30'
                    }`}>
                      <span className="text-[11px] font-black uppercase tracking-[0.2em]">Select Service</span>
                      <Plus className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Animated background glow on hover */}
              <div className={`absolute inset-0 rounded-[2.5rem] opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none ${
                theme === 'dark' ? 'bg-gradient-to-br from-blue-500/10 via-transparent to-transparent' : 'bg-gradient-to-br from-blue-600/[0.03] via-transparent to-transparent'
              }`} />
            </div>
          ))
        )}
      </div>
    </div>
  );
};
