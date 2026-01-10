import React, { useState } from 'react';
import { Search, Heart, Plus, ChevronDown } from 'lucide-react';
import { ServiceIcon } from '../ServiceIcon';
import { getPlatformIcon, getServiceIcon, getEffectiveMarkup, formatPrice } from '../../utils';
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
  console.log('ServicesTab render:', {
    dbPlatformsCount: dbPlatforms?.length,
    dbCategoriesCount: dbCategories?.length,
    sortedServicesCount: sortedServices?.length,
    selectedPlatformId,
    selectedCategory
  });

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
              className={`w-full text-[13px] font-black uppercase tracking-widest rounded-xl py-3 pl-10 pr-10 focus:outline-none transition-all border ${
                theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white placeholder:text-white/10 focus:border-blue-500/50' 
                  : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-blue-500/50'
              }`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button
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
            className={`flex items-center gap-2 px-4 py-3 rounded-2xl transition-all border text-[14px] font-black uppercase tracking-widest active:scale-95 ${
              !selectedPlatformId 
                ? 'bg-[#2E6FF2] border-[#2E6FF2] text-white shadow-[0_4px_12px_rgba(46,111,242,0.3)]' 
                : theme === 'dark' 
                  ? 'bg-white/5 border-white/5 text-white/40' 
                  : 'bg-white border-gray-200 text-gray-500 shadow-sm'
            }`}
          >
            <div className="w-4 h-4 flex items-center justify-center text-sm">🚀</div>
            <span>All Platforms</span>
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
                className={`flex items-center gap-2 px-4 py-3 rounded-2xl transition-all border text-[14px] font-black uppercase tracking-widest active:scale-95 ${
                  selectedPlatformId === platform.id 
                    ? 'bg-[#2E6FF2] border-[#2E6FF2] text-white shadow-[0_4px_12px_rgba(46,111,242,0.3)]' 
                    : theme === 'dark' 
                      ? 'bg-white border-white/5 text-white/40' 
                      : 'bg-white border-gray-100 text-gray-500 shadow-sm'
                }`}
              >
                <div className="w-4 h-4 flex items-center justify-center">
                  <ServiceIcon icon={platform.icon || getPlatformIcon(platform.name)} size="xs" />
                </div>
                <span className="truncate">{platform.name}</span>
              </button>
            ))}
        </div>
      </div>

      {/* Category Dropdown - Sleek */}
      <div className="relative">
        <Select
          value={selectedCategory || "all"}
          onValueChange={(val) => {
            setSelectedCategory(val === "all" ? null : val);
            triggerHaptic('selection');
          }}
        >
          <SelectTrigger className={cn(
            "h-14",
            theme === 'dark' ? 'bg-white/5 border-white/5 text-white' : 'bg-white border-gray-200 text-blue-600'
          )}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Plus className="w-4 h-4 text-blue-500" />
              </div>
              <span className="text-[14px] font-black uppercase tracking-widest">
                <SelectValue placeholder="ALL CATEGORIES" />
              </span>
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">ALL CATEGORIES</SelectItem>
            {(() => {
              const filteredCats = [...(dbCategories || [])].filter(cat => !selectedPlatformId || cat.platform_id === selectedPlatformId);
              return filteredCats
                .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
                .map(cat => (
                  <SelectItem key={cat.id} value={cat.name}>{cat.name}</SelectItem>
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
          <div className="py-12 text-center opacity-40 text-[14px] font-black uppercase tracking-widest">
            No Services Found
          </div>
        ) : (
          <div className="divide-y divide-white/5 dark:divide-white/5 divide-gray-100">
            {sortedServices.map(service => (
              <div 
                key={service.id}
                onClick={() => {
                  setSelectedService(service);
                  handleTabChange('new-order');
                  triggerHaptic('selection');
                }}
                className={`flex items-center gap-3 p-4 hover:bg-blue-500/5 transition-all cursor-pointer group active:bg-blue-500/10`}
              >
                <div className="w-8 h-8 flex-shrink-0 flex items-center justify-center">
                  <ServiceIcon 
                    icon={service.icon || getServiceIcon(service)} 
                    name={service.name}
                    size="sm"
                    theme={theme}
                  />
                </div>

                <div className="w-5 h-5 flex-shrink-0 flex items-center justify-center opacity-40">
                  <Heart className={`w-4 h-4 ${favorites.includes(service.id) ? 'fill-red-500 text-red-500 opacity-100' : ''}`} />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-[15px] font-black opacity-20 min-w-[40px]`}>
                      #{service.id}
                    </span>
                    <h3 className={`text-[17px] font-black leading-tight truncate ${
                      theme === 'dark' ? 'text-white' : 'text-gray-900'
                    }`}>
                      {service.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 ml-[50px]">
                    <span className="text-[14px] font-bold uppercase tracking-widest opacity-30">
                      {service.categories?.name || service.category}
                    </span>
                    {/* Health Status Indicator */}
                    <div className="flex items-center gap-1">
                      <div className={`w-1.5 h-1.5 rounded-full ${
                        (service.health_status || 'Unknown').toLowerCase() === 'good' ? 'bg-green-500 shadow-[0_0_5px_rgba(34,197,94,0.5)]' :
                        (service.health_status || 'Unknown').toLowerCase() === 'fair' ? 'bg-amber-500 shadow-[0_0_5px_rgba(245,158,11,0.5)]' :
                        (service.health_status || 'Unknown').toLowerCase() === 'poor' ? 'bg-red-500 shadow-[0_0_5px_rgba(239,68,68,0.5)]' :
                        'bg-gray-500 shadow-[0_0_5px_rgba(107,114,128,0.5)]'
                      }`} />
                      <span className={`text-[13px] font-black uppercase tracking-widest ${
                        (service.health_status || 'Unknown').toLowerCase() === 'good' ? 'text-green-500/60' :
                        (service.health_status || 'Unknown').toLowerCase() === 'fair' ? 'text-amber-500/60' :
                        (service.health_status || 'Unknown').toLowerCase() === 'poor' ? 'text-red-500/60' :
                        'text-gray-500/60'
                      }`}>
                        {service.health_status || 'Unknown'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right flex flex-col items-end">
                  <div className={`text-[17px] font-black ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'}`}>
                    {(() => {
                      const price = getPrice(service.rate_per_1000_base * (1 + (getEffectiveMarkup(service) / 100)), 'USD');
                      return formatPrice(price.amount, price.currency);
                    })()}
                  </div>
                  <div className="text-[13px] font-black uppercase tracking-widest opacity-20 leading-none">Per 1k</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};