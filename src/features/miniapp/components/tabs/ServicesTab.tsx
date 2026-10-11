import React from 'react';
import { Search, Heart, Plus } from 'lucide-react';
import { ServiceIcon } from '../ServiceIcon';
import { getPlatformIcon, getEffectiveMarkup, formatPrice, getDisplayHealth } from '../../utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { cn } from '@/lib/shared/utils';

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
  getPrice: (amount: number, fromCurrency?: string, includeSpread?: boolean, allowUSDfallback?: boolean, targetCurrencyOverride?: string) => { amount: number; currency: string };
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
  sortBy: _sortBy,
  setSortBy: _setSortBy,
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
  canSeeProviders: _canSeeProviders,
  ServicesSkeleton,
  handleTabChange
}) => {
  if (loading) return <ServicesSkeleton theme={theme} />;

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Search Bar - Compact */}
      <div className={`sticky top-16 z-30 -mx-4 px-4 sm:mx-0 sm:px-0 py-2 ${theme === 'dark' ? 'bg-[#050505]/80' : 'bg-[#F8FAFC]/80'} backdrop-blur-xl transition-all duration-300`}>
        <div className="flex items-center gap-2">
          <div className="relative group flex-1">
            <Search className={`absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 transition-all duration-300 ${
              theme === 'dark' ? 'text-white/20 group-focus-within:text-blue-500' : 'text-gray-400 group-focus-within:text-blue-600'
            }`} />
            <input 
              type="text"
              placeholder="SEARCH SERVICES..."
              className={`w-full text-base font-black uppercase tracking-widest rounded-xl py-3 pl-10 pr-10 focus:outline-none transition-all border ${
                theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white placeholder:text-white/30 focus:border-blue-500/50' 
                  : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-blue-500/50'
              }`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button
            type="button"
            aria-label="Show favorites only"
            aria-pressed={showFavoritesOnly}
            onClick={() => {
              setShowFavoritesOnly(!showFavoritesOnly);
              triggerHaptic('selection');
            }}
            className={`w-10 h-10 rounded-xl transition-all border flex items-center justify-center ${
              showFavoritesOnly 
                ? 'bg-red-500 border-red-500 text-white shadow-lg shadow-red-500/20' 
                : theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/20' 
                  : 'bg-white border-gray-200 text-gray-400'
            }`}
          >
            <Heart className={`w-4 h-4 ${showFavoritesOnly ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      {/* Platforms Grid - Two Columns */}
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              setSelectedPlatformId(null);
              setSelectedCategory(null);
              triggerHaptic('light');
            }}
            className={`flex items-center gap-2 px-4 py-3 rounded-2xl transition-all border text-[11px] font-black uppercase tracking-widest active:scale-95 ${
              !selectedPlatformId 
                ? 'bg-[#2E6FF2] border-[#2E6FF2] text-white shadow-[0_4px_12px_rgba(46,111,242,0.3)]' 
                : theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/60 hover:bg-white/10' 
                  : 'bg-white border-gray-200 text-gray-500 shadow-sm hover:bg-gray-50'
            }`}
          >
            <div className="w-4 h-4 flex items-center justify-center text-xs">🚀</div>
            All
          </button>
          
          <button
            onClick={() => {
              setSelectedPlatformId(null);
              setSelectedCategory('Favorites');
              triggerHaptic('light');
            }}
            className={`flex items-center gap-2 px-4 py-3 rounded-2xl transition-all border text-[11px] font-black uppercase tracking-widest active:scale-95 ${
              !selectedPlatformId && selectedCategory === 'Favorites'
                ? 'bg-[#2E6FF2] border-[#2E6FF2] text-white shadow-[0_4px_12px_rgba(46,111,242,0.3)]' 
                : theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/60 hover:bg-white/10' 
                  : 'bg-white border-gray-200 text-gray-500 shadow-sm hover:bg-gray-50'
            }`}
          >
            <div className="w-4 h-4 flex items-center justify-center text-xs">⭐</div>
            Favorites
          </button>

          {[...(dbPlatforms || [])]
            .filter(p => p.is_active !== false)
            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || (a.name || '').localeCompare(b.name || ''))
            .map(platform => (
              <button
                key={platform.id}
                onClick={() => {
                  setSelectedPlatformId(platform.id);
                  setSelectedCategory(null);
                  triggerHaptic('light');
                }}
                className={`flex items-center gap-2 px-4 py-3 rounded-2xl transition-all border text-[11px] font-black uppercase tracking-widest active:scale-95 ${
              selectedPlatformId === platform.id
                ? 'bg-[#2E6FF2] border-[#2E6FF2] text-white shadow-[0_4px_12px_rgba(46,111,242,0.3)]' 
                : theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/60' 
                  : 'bg-white border-gray-100 text-gray-500 shadow-sm'
            }`}
          >
            <ServiceIcon 
               icon={platform.icon || getPlatformIcon(platform.name)} 
               name={platform.name}
               size="xs"
               theme="transparent"
               version={platform.id}
             />
            <span>{platform.name}</span>
          </button>
            ))}
        </div>
      </div>

      {/* Category Dropdown - Modernized */}
      <div className="relative group">
        <Select
          value={selectedCategory || "all"}
          onValueChange={(val) => {
            setSelectedCategory(val === "all" ? null : val);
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
                <span className={`text-[9px] font-black uppercase tracking-[0.2em] opacity-40`}>Category</span>
                <span className="text-[11px] font-black uppercase tracking-widest">
                  <SelectValue placeholder="ALL CATEGORIES" />
                </span>
              </div>
            </div>
          </SelectTrigger>
          <SelectContent className={`rounded-2xl border-white/5 shadow-2xl p-1 max-h-[40vh] w-[var(--radix-select-trigger-width)] ${
            theme === 'dark' ? 'bg-[#111]' : 'bg-white'
          }`}>
            <SelectItem value="all" className="rounded-xl py-3 focus:bg-blue-600 focus:text-white">
              <span className="text-[11px] font-black uppercase tracking-widest">ALL CATEGORIES</span>
            </SelectItem>
            {favorites.length > 0 && (
              <SelectItem value="Favorites" className="rounded-xl py-3 focus:bg-blue-600 focus:text-white">
                <div className="flex items-center gap-2">
                  <Heart className="w-3 h-3 fill-red-500 text-red-500" />
                  <span className="text-[11px] font-black uppercase tracking-widest">MY FAVORITES</span>
                </div>
              </SelectItem>
            )}
            {(() => {
              const filteredCats = [...(dbCategories || [])].filter(cat => 
                (cat.is_active !== false) && 
                (!selectedPlatformId || String(cat.platform_id) === String(selectedPlatformId))
              );
              return filteredCats
                .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
                .map(cat => (
                  <SelectItem key={cat.id} value={cat.id.toString()} className="rounded-xl py-3 focus:bg-blue-600 focus:text-white">
                    <span className="text-[11px] font-black uppercase tracking-widest">{cat.name}</span>
                  </SelectItem>
                ));
            })()}
          </SelectContent>
        </Select>
      </div>

      {/* Services List - List Layout matching Screenshot */}
      <div className={`rounded-2xl border overflow-hidden ${
        theme === 'dark' ? 'bg-[#0A0A0A] border-white/5' : 'bg-white border-gray-200 shadow-sm'
      }`}>
        {sortedServices.length === 0 ? (
          <div className="py-12 text-center opacity-40 text-[11px] font-black uppercase tracking-widest">
            No Services Found
          </div>
        ) : (
          <div className={`divide-y ${theme === 'dark' ? 'divide-white/5' : 'divide-gray-100'}`}>
            {sortedServices.map(service => {
              const isDown = service.providers?.status === 'down';
              return (
                <div 
                  key={service.id}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return;
                    e.preventDefault();
                    if (isDown) {
                      triggerHaptic('error');
                      return;
                    }
                    setSelectedService(service);
                    handleTabChange('new-order');
                    triggerHaptic('selection');
                  }}
                  onClick={() => {
                    if (isDown) {
                      triggerHaptic('error');
                      return;
                    }
                    setSelectedService(service);
                    handleTabChange('new-order');
                    triggerHaptic('selection');
                  }}
                  className={cn(
                    "flex items-center gap-3 p-4 transition-all cursor-pointer group",
                    isDown 
                      ? "opacity-40 grayscale cursor-not-allowed bg-black/5" 
                      : "hover:bg-blue-500/5 active:bg-blue-500/10"
                  )}
                >
                  <div className="w-8 h-8 flex-shrink-0 flex items-center justify-center">
                    <ServiceIcon 
                      service={service} 
                      name={service.name}
                      size="sm"
                      theme={theme}
                      version={service.id}
                    />
                  </div>

                  <button 
                    type="button"
                    aria-label={favorites.includes(service.id) ? `Remove ${service.name} from favorites` : `Add ${service.name} to favorites`}
                    aria-pressed={favorites.includes(service.id)}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(service.id);
                    }}
                    className="relative w-8 h-8 flex-shrink-0 flex items-center justify-center cursor-pointer active:scale-75 transition-all hover:bg-red-500/10 rounded-full before:absolute before:-inset-2 before:content-['']"
                  >
                    <Heart className={`w-4 h-4 transition-colors ${favorites.includes(service.id) ? 'fill-red-500 text-red-500 opacity-100' : 'text-foreground/20 opacity-40'}`} />
                  </button>
                  
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>
                        {(() => {
                          const sCategoryId = service.category_id || service.categories?.id;
                          const dbCat = dbCategories.find(c => String(c.id) === String(sCategoryId));
                          return dbCat?.name || service.categories?.name || service.category || '';
                        })()}
                      </span>
                      {(() => {
                        const health = getDisplayHealth(service);
                        return (
                          <div className={cn(
                            "flex items-center gap-1 px-1.5 py-0.5 rounded-full border shadow-[0_0_8px_rgba(0,0,0,0.05)]",
                            health.color === 'green' ? 'bg-green-500/10 border-green-500/20' :
                            health.color === 'amber' ? 'bg-amber-500/10 border-amber-500/20' :
                            health.color === 'red' ? 'bg-red-500/10 border-red-500/20' :
                            health.color === 'gray' ? 'bg-gray-500/10 border-gray-500/20' :
                            'bg-blue-500/10 border-blue-500/20'
                          )}>
                            <div className={cn(
                              "w-1 h-1 rounded-full animate-pulse shadow-sm",
                              health.color === 'green' ? 'bg-green-500 shadow-[0_0_4px_rgba(34,197,94,0.8)]' :
                              health.color === 'amber' ? 'bg-amber-500 shadow-[0_0_4px_rgba(245,158,11,0.8)]' :
                              health.color === 'red' ? 'bg-red-500 shadow-[0_0_4px_rgba(239,68,68,0.8)]' :
                              health.color === 'gray' ? 'bg-gray-500 shadow-[0_0_4px_rgba(107,114,128,0.8)]' :
                              'bg-blue-500 shadow-[0_0_4px_rgba(59,130,246,0.8)]'
                            )} />
                            <span className={cn(
                              "text-[8px] font-black uppercase tracking-widest",
                              health.color === 'green' ? 'text-green-500' :
                              health.color === 'amber' ? 'text-amber-500' :
                              health.color === 'red' ? 'text-red-500' :
                              health.color === 'gray' ? 'text-gray-500' :
                              'text-blue-500'
                            )}>
                              {health.label}
                            </span>
                          </div>
                        );
                      })()}

                      {/* Refill & Cancel Badges */}
                      {!isDown && (service.has_refill || service.has_cancel) && (
                        <div className="flex items-center gap-1">
                          {service.has_refill && (
                            <div className={`px-1.5 py-0.5 rounded-full border text-[8px] font-black uppercase tracking-widest ${
                              theme === 'dark' ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' : 'bg-blue-50 border-blue-100 text-blue-600'
                            }`}>
                              REFILL
                            </div>
                          )}
                          {service.has_cancel && (
                            <div className={`px-1.5 py-0.5 rounded-full border text-[8px] font-black uppercase tracking-widest ${
                              theme === 'dark' ? 'bg-purple-500/10 border-purple-500/20 text-purple-400' : 'bg-purple-50 border-purple-100 text-purple-600'
                            }`}>
                              CANCEL
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <h3 className={cn(
                      "text-[11px] font-black uppercase leading-tight tracking-tight",
                      theme === 'dark' ? 'text-white/90 group-hover:text-white' : 'text-gray-900',
                      isDown && "opacity-60"
                    )}>
                      {service.name}
                      {isDown && <span className="ml-2 text-[9px] lowercase font-medium opacity-60">(Temporarily Unavailable)</span>}
                    </h3>
                  </div>

                  <div className="text-right flex flex-col items-end">
                    <div className={cn(
                      "text-[12px] font-black",
                      theme === 'dark' ? 'text-blue-400' : 'text-blue-600',
                      isDown && "text-gray-400"
                    )}>
                      {(() => {
                        const price = getPrice(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100)), 'USD', true);
                        return formatPrice(price.amount, price.currency);
                      })()}
                    </div>
                    <div className="text-[10px] font-black uppercase tracking-widest opacity-40 leading-none">Per 1k</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
