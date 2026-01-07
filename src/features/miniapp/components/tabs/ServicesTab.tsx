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
      <div className={`sticky top-[80px] z-30 -mx-4 px-4 sm:mx-0 sm:px-0 py-3 ${theme === 'dark' ? 'bg-[#050505]/80' : 'bg-[#F8FAFC]/80'} backdrop-blur-md space-y-4`}>
        <div className="flex items-center gap-3">
          <div className="relative group flex-1">
            <Search className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'} group-focus-within:text-blue-500 transition-colors`} />
            <input 
              type="text"
              placeholder="Search services..."
              className={`w-full ${theme === 'dark' ? 'bg-white/5 border-white/10 text-white' : 'bg-white border-gray-200 text-gray-900 shadow-sm'} rounded-2xl py-3.5 pl-11 pr-12 text-sm font-medium focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:${theme === 'dark' ? 'text-white/10' : 'text-gray-400'}`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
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
          <button
            onClick={() => {
              setShowFavoritesOnly(!showFavoritesOnly);
              triggerHaptic('selection');
            }}
            className={`p-3.5 rounded-2xl transition-all border flex items-center justify-center ${
              showFavoritesOnly 
                ? 'bg-red-500/10 border-red-500/20 text-red-500' 
                : theme === 'dark' 
                  ? 'bg-white/5 border-white/10 text-white/20 hover:bg-white/10' 
                  : 'bg-white border-gray-200 text-gray-400 hover:bg-gray-50'
            }`}
          >
            <Heart className={`w-4 h-4 ${showFavoritesOnly ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
            <select 
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as any);
                triggerHaptic('selection');
              }}
              className={`bg-transparent text-[10px] font-black uppercase tracking-widest border-none focus:ring-0 ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'} cursor-pointer`}
            >
              <option value="default">Default Sort</option>
              <option value="price_asc">Price Low-High</option>
              <option value="price_desc">Price High-Low</option>
              <option value="popularity">Popularity</option>
              <option value="speed">Speed</option>
            </select>
          </div>
          <span className={`text-[10px] font-black ${theme === 'dark' ? 'text-blue-400/40' : 'text-blue-600/40'} uppercase tracking-widest`}>
            {sortedServices.length} Services
          </span>
        </div>
      </div>

      {/* Platforms Grid */}
      <div className="space-y-4">
        <h2 className={`text-[10px] font-black ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'} uppercase tracking-[0.3em] px-1`}>Platforms</h2>
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
          <button
            onClick={() => {
              setSelectedPlatformId(null);
              setSelectedCategory(null);
              triggerHaptic('light');
            }}
            className={`flex flex-col items-center gap-2 p-3 rounded-2xl transition-all border ${
              !selectedPlatformId 
                ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20 scale-95' 
                : theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                  : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50 shadow-sm'
            }`}
          >
            <div className="text-xl">🚀</div>
            <span className="text-[10px] font-black uppercase tracking-tight">All</span>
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
              className={`flex flex-col items-center gap-2 p-3 rounded-2xl transition-all border ${
                selectedPlatformId === platform.id 
                  ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/20 scale-95' 
                  : theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                    : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50 shadow-sm'
              }`}
            >
              <div className="text-xl">{platform.icon || getPlatformIcon(platform.name)}</div>
              <span className="text-[10px] font-black uppercase tracking-tight truncate w-full text-center">{platform.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Categories Pills */}
      {(selectedPlatformId || dbCategories.length > 0) && (
        <div className="space-y-4">
          <h2 className={`text-[10px] font-black ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'} uppercase tracking-[0.3em] px-1`}>Categories</h2>
          <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
            <button
              onClick={() => {
                setSelectedCategory(null);
                triggerHaptic('light');
              }}
              className={`flex-shrink-0 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all border flex items-center gap-2 ${
                !selectedCategory 
                  ? 'bg-blue-600 border-blue-400 text-white' 
                  : theme === 'dark' 
                    ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                    : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
              }`}
            >
              <span>📂</span> All Categories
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
                  className={`flex-shrink-0 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all border flex items-center gap-2 ${
                    selectedCategory === cat.name 
                      ? 'bg-blue-600 border-blue-400 text-white' 
                      : theme === 'dark' 
                        ? 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10' 
                        : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  {cat.icon && <span>{cat.icon}</span>}
                  {cat.name}
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Enhanced Services Grid */}
      <div className="grid grid-cols-1 gap-4">
        {sortedServices.length === 0 ? (
          <div className={`py-20 text-center space-y-4 rounded-[32px] border border-dashed ${
            theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
          }`}>
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
              theme === 'dark' ? 'bg-white/5' : 'bg-white shadow-sm border border-gray-100'
            }`}>
              <Search className={`w-8 h-8 ${theme === 'dark' ? 'text-white/10' : 'text-gray-300'}`} />
            </div>
            <div className="space-y-1">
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
              className={`text-[10px] font-black uppercase tracking-widest hover:underline px-4 py-2 rounded-xl transition-all ${
                theme === 'dark' ? 'text-blue-400 bg-blue-500/10 hover:bg-blue-500/20' : 'text-blue-600 bg-blue-50 hover:bg-blue-100'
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
              className={`group relative p-5 rounded-[28px] active:scale-[0.98] transition-all cursor-pointer overflow-hidden border hover:scale-[1.01] hover:shadow-xl ${
                theme === 'dark' 
                  ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20 shadow-blue-900/10' 
                  : 'bg-white border-gray-100 hover:bg-gray-50 hover:border-gray-200 shadow-sm hover:shadow-blue-600/5'
              }`}
            >
              {/* Highlight Glow */}
              <div className={`absolute top-0 right-0 w-32 h-32 blur-3xl -translate-y-1/2 translate-x-1/2 transition-colors ${
                theme === 'dark' ? 'bg-blue-600/5 group-hover:bg-blue-600/10' : 'bg-blue-600/10 group-hover:bg-blue-600/20'
              }`}></div>
              
              <div className="relative z-10 flex justify-between items-start mb-4">
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 ${
                      theme === 'dark' ? 'text-blue-400 border-blue-500/20' : 'text-blue-600 border-blue-200 bg-blue-50/50'
                    }`}>
                      {service.categories?.name || service.category || 'General'}
                    </Badge>
                    {canSeeProviders && service.providers?.name && (
                      <Badge variant="outline" className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 ${
                        theme === 'dark' ? 'text-purple-400 border-purple-500/20' : 'text-purple-600 border-purple-200 bg-purple-50/50'
                      }`}>
                        {service.providers.name}
                      </Badge>
                    )}
                    {service.eta_hint && (
                      <span className="text-[8px] font-black text-green-500/60 uppercase tracking-widest flex items-center gap-1">
                        <span className="w-1 h-1 bg-green-500 rounded-full animate-pulse"></span>
                        {service.eta_hint}
                      </span>
                    )}
                    {/* Health Badge */}
                    <div className="flex items-center gap-1.5 ml-auto">
                      {service.health_status === 'Good' && (
                        <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full ${theme === 'dark' ? 'bg-green-500/10 border-green-500/20' : 'bg-green-50 border-green-100'}`}>
                          <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                          <span className={`text-[9px] font-black ${theme === 'dark' ? 'text-green-500' : 'text-green-600'} uppercase tracking-widest`}>Good</span>
                        </div>
                      )}
                      {service.health_status === 'Fair' && (
                        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full ${theme === 'dark' ? 'bg-amber-500/10 border-amber-500/20' : 'bg-amber-50 border-amber-100'}`}>
                          <div className="w-1.5 h-1.5 bg-amber-500 rounded-full"></div>
                          <span className={`text-[9px] font-black ${theme === 'dark' ? 'text-amber-500' : 'text-amber-600'} uppercase tracking-widest`}>Fair</span>
                        </div>
                      )}
                      {service.health_status === 'Poor' && (
                        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full ${theme === 'dark' ? 'bg-red-500/10 border-red-500/20' : 'bg-red-50 border-red-100'}`}>
                          <div className="w-1.5 h-1.5 bg-red-500 rounded-full"></div>
                          <span className={`text-[9px] font-black ${theme === 'dark' ? 'text-red-500' : 'text-red-600'} uppercase tracking-widest`}>Poor</span>
                        </div>
                      )}
                      {(!service.health_status || service.health_status === 'Unknown') && (
                        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full ${theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-100'}`}>
                          <div className={`w-1.5 h-1.5 ${theme === 'dark' ? 'bg-white/20' : 'bg-gray-300'} rounded-full`}></div>
                          <span className={`text-[9px] font-black ${theme === 'dark' ? 'text-white/30' : 'text-gray-400'} uppercase tracking-widest`}>Unknown</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {service.has_refill && (
                      <Badge className="bg-green-500/10 text-green-500 border-none text-[7px] font-black uppercase tracking-[0.2em] px-1.5 py-0.5">Refill</Badge>
                    )}
                    {service.has_cancel && (
                      <Badge className="bg-red-500/10 text-red-500 border-none text-[7px] font-black uppercase tracking-[0.2em] px-1.5 py-0.5">Cancel</Badge>
                    )}
                    {service.has_drip && (
                      <Badge className="bg-blue-500/10 text-blue-500 border-none text-[7px] font-black uppercase tracking-[0.2em] px-1.5 py-0.5">Drip</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xl flex-shrink-0">{getServiceIcon(service)}</span>
                    <h3 className={`font-black text-base sm:text-lg leading-tight group-hover:text-blue-400 transition-colors truncate ${
                      theme === 'dark' ? 'text-white' : 'text-gray-900'
                    }`}>{service.name}</h3>
                  </div>
                  
                  {/* Health Metrics Tooltip (Simplified for MiniApp) */}
                    {service.health_status !== 'Unknown' && service.health_metrics && (
                      <div className="mt-1 flex items-center gap-3">
                        <span className={`text-[9px] font-black uppercase tracking-widest ${
                          theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                        }`}>
                          Success: {Math.round(service.health_metrics.success_rate || 0)}%
                        </span>
                        {(service.health_metrics.avg_completion_time || 0) > 0 && (
                          <span className={`text-[9px] font-black uppercase tracking-widest ${
                            theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                          }`}>
                            Avg: {Math.round(service.health_metrics.avg_completion_time)}m
                          </span>
                        )}
                      </div>
                    )}

                  {/* Guidance Message */}
                  {service.health_status === 'Poor' && (
                    <div className={`mt-2 py-1 px-2 border rounded-lg ${
                      theme === 'dark' ? 'bg-red-500/10 border-red-500/20' : 'bg-red-50 border-red-100'
                    }`}>
                      <p className="text-[8px] font-black text-red-500 uppercase tracking-widest">
                        Warning: Frequent issues detected.
                      </p>
                    </div>
                  )}
                  {service.health_status === 'Good' && (
                    <div className={`mt-2 py-1 px-2 border rounded-lg ${
                      theme === 'dark' ? 'bg-green-500/10 border-green-500/20' : 'bg-green-50 border-green-100'
                    }`}>
                      <p className="text-[8px] font-black text-green-500 uppercase tracking-widest">
                        Reassurance: Performing reliably.
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(service.id);
                    }}
                    className={`p-2 rounded-xl transition-all ${
                      favorites.includes(service.id)
                        ? 'text-red-500 bg-red-500/10'
                        : theme === 'dark'
                          ? 'text-white/20 hover:text-white/40 hover:bg-white/5'
                          : 'text-gray-300 hover:text-gray-500 hover:bg-gray-100'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${favorites.includes(service.id) ? 'fill-current' : ''}`} />
                  </button>
                  <div className="flex flex-col items-end">
                    <span className={`text-[14px] font-black leading-none ${
                      theme === 'dark' ? 'text-white' : 'text-gray-900'
                    }`}>
                      {(() => {
                        const price = getPrice(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100)));
                        return formatPrice(price.amount, price.currency);
                      })()}
                    </span>
                    <span className={`text-[8px] font-black uppercase tracking-widest mt-1 ${
                      theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                    }`}>Per 1k</span>
                  </div>
                </div>
              </div>
              
              <div className="relative z-10 mb-6">
                <p className={`text-[11px] leading-relaxed font-medium transition-all duration-300 ${
                  expandedDescriptions[service.id] ? '' : 'line-clamp-2'
                } ${
                  theme === 'dark' ? 'text-white/40' : 'text-gray-500'
                }`}>
                  {service.description || "Premium quality growth service with high retention and fast delivery."}
                </p>
                {service.description && service.description.length > 80 && (
                  <button 
                    onClick={(e) => toggleDescription(e, service.id)}
                    className={`mt-2 flex items-center gap-1 text-[9px] font-black uppercase tracking-widest transition-colors ${
                      theme === 'dark' ? 'text-blue-400/60 hover:text-blue-400' : 'text-blue-600/60 hover:text-blue-600'
                    }`}
                  >
                    {expandedDescriptions[service.id] ? (
                      <>
                        <ChevronUp className="w-3 h-3" />
                        Show Less
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3 h-3" />
                        Read More
                      </>
                    )}
                  </button>
                )}
              </div>
              
              <div className={`relative z-10 flex items-center justify-between pt-5 border-t ${
                theme === 'dark' ? 'border-white/5' : 'border-gray-100'
              }`}>
                <div className="flex gap-6">
                  <div className="flex flex-col">
                    <span className={`text-[8px] font-black uppercase tracking-widest mb-1 ${
                      theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                    }`}>Min Order</span>
                    <span className={`text-xs font-black ${
                      theme === 'dark' ? 'text-white/60' : 'text-gray-700'
                    }`}>{ (service.min_qty || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className={`text-[8px] font-black uppercase tracking-widest mb-1 ${
                      theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                    }`}>Max Order</span>
                    <span className={`text-xs font-black ${
                      theme === 'dark' ? 'text-white/60' : 'text-gray-700'
                    }`}>{ (service.max_qty || 0).toLocaleString()}</span>
                  </div>
                </div>
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-all group-hover:bg-blue-600 group-hover:text-white group-hover:shadow-lg group-hover:shadow-blue-600/20 ${
                  theme === 'dark' ? 'bg-white/5 text-white/40' : 'bg-gray-100 text-gray-400'
                }`}>
                  <Plus className="w-4 h-4" />
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
