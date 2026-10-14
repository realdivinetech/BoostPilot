'use client';

import { useState, useEffect, useMemo, useCallback, memo } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createService, updateService, deleteService, resetServiceHealth, bulkServicesAction } from '@/features/services/actions';
import { createPlatform, updatePlatform, deletePlatform, bulkPlatformsAction } from '@/features/platforms/actions';
import { createCategory, updateCategory, deleteCategory, bulkCategoriesAction } from '@/features/categories/actions';
import { Pencil, Trash2, Plus, X, Download, Settings, Layers, Box, Search, ChevronDown, RefreshCw, Coins } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/api/client';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { Button } from '@/components/ui/button';
import { ClientPortal } from '@/components/ui/client-portal';
import { useModalDismiss } from '@/lib/shared/use-modal-dismiss';
import { Service, SimpleProvider, ServicesClientProps, Platform, Category } from '@/lib/shared/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrency } from '@/features/admin/context/CurrencyContext';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/shared/utils';
import ImagePicker from '@/features/media/components/ImagePicker';
import { getServiceIcon } from '@/lib/shared/icons';

// --- Memoized Components ---

const resolveIcon = (icon: string | undefined) => {
    if (!icon) return null;
    if (icon.startsWith('http') || icon.startsWith('data:')) return icon;
    
    // Check if it's a relative storage path
    const isRelative = !icon.startsWith('/') && (icon.includes('/') || icon.includes('.'));
    if (isRelative) {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (supabaseUrl) {
        return `${supabaseUrl}/storage/v1/object/public/media/${icon}`;
      }
    }
    return null; // Return null if it's just text (emoji)
  };

const ProfitEstimator = ({ baseRate, markup, currency, fxRates }: { baseRate: number, markup: number, currency: string, fxRates: Record<string, number> }) => {
  const userPriceUSD = baseRate * (1 + markup / 100);
  const rate = fxRates[currency] || (currency === 'NGN' ? 1500 : 1);
  const userPriceLocal = userPriceUSD * rate;
  const profitUSD = userPriceUSD - baseRate;
  const profitLocal = profitUSD * rate;

  return (
    <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Coins className="h-4 w-4 text-primary" />
          </div>
          <span className="text-[12px] font-black uppercase tracking-widest text-primary">Profit Estimator</span>
        </div>
        <Badge variant="outline" className="bg-background/50 border-primary/20 text-[10px] font-black uppercase tracking-widest">Per 1k Orders</Badge>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">User Price</span>
          <div className="flex flex-col">
            <span className="text-[16px] font-black text-foreground">
              {currency === 'NGN' ? '₦' : '$'}{userPriceLocal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="text-[11px] font-bold text-muted-foreground/40">${userPriceUSD.toFixed(2)} USD</span>
          </div>
        </div>
        <div className="space-y-1">
          <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">Your Profit</span>
          <div className="flex flex-col">
            <span className="text-[16px] font-black text-emerald-500">
              +{currency === 'NGN' ? '₦' : '$'}{profitLocal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="text-[11px] font-bold text-emerald-500/40">+${profitUSD.toFixed(2)} USD</span>
          </div>
        </div>
      </div>
    </div>
  );
};

  const ServiceRow = memo(({ 
  svc, 
  adminCurrency,
  platform,
  category,
  provider,
  amountInAdminCurrency,
  effectiveMarkup,
  handleOpenEdit,
  handleDuplicate,
  handleDelete,
  handleResetHealth,
  confirmDeleteId,
  isSelected,
  onToggleSelect
}: { 
  svc: Service, 
  adminCurrency: string,
  platform: Platform | undefined,
  category: Category | undefined,
  provider: SimpleProvider | undefined,
  amountInAdminCurrency: (usd: number) => number,
  effectiveMarkup: { val: number, source: string },
  handleOpenEdit: (s: Service) => void,
  handleDuplicate: (s: Service) => void,
  handleDelete: (id: number) => void,
  handleResetHealth: (id: number) => void,
  confirmDeleteId: number | null,
  isSelected: boolean,
  onToggleSelect: (id: number) => void
}) => {
  const icon = getServiceIcon({ ...svc, categories: category, platforms: platform });
  const resolvedIcon = resolveIcon(icon);

  return (
    <TableRow className={cn(
      "group hover:bg-muted/30 transition-all duration-500 border-border",
      isSelected && "bg-primary/5 hover:bg-primary/10"
    )}>
      <TableCell className="w-10 px-4">
        <input 
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(svc.id)}
          className="w-5 h-5 rounded-lg border-border bg-muted/50 text-primary focus:ring-primary/20 transition-all cursor-pointer"
        />
      </TableCell>
      <TableCell className="font-mono text-[14px] text-muted-foreground whitespace-nowrap py-4 px-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1">
            <span className="text-[10px] font-black uppercase tracking-widest opacity-40">Pos:</span>
            <span className="font-black text-primary">#{svc.sort_order || 0}</span>
          </div>
          <span className="text-[11px] font-bold opacity-30">ID: {svc.id}</span>
        </div>
      </TableCell>
      <TableCell className="py-4 px-4 max-w-[280px]">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            {icon && (
              <div className="w-10 h-10 shrink-0 rounded-xl bg-muted/50 flex items-center justify-center text-xl shadow-inner border border-border group-hover:scale-110 transition-transform duration-500 overflow-hidden relative">
                {resolvedIcon ? (
                  <Image 
                    src={resolvedIcon} 
                    alt="" 
                    fill 
                    className="object-cover"
                  />
                ) : (
                  icon
                )}
              </div>
            )}
            <span
              title={svc.name}
              className="font-black text-[15px] leading-snug text-foreground group-hover:text-primary transition-all duration-500 line-clamp-2"
            >
              {svc.name}
            </span>
          </div>
          <div className="md:hidden flex flex-wrap gap-2 mt-2">
            <Badge variant="outline" className="uppercase text-[9px] font-black tracking-widest px-2 py-0.5 h-5 rounded-lg border-primary/20 text-primary bg-primary/5">
              {platform?.name || 'No Plat'}
            </Badge>
            <span className="text-[10px] font-black text-muted-foreground/40 uppercase tracking-[0.15em] py-0.5">
              {category?.name || svc.category || 'No Cat'}
            </span>
          </div>
        </div>
      </TableCell>
      <TableCell className="whitespace-nowrap py-4 px-4 hidden md:table-cell">
        <div className="flex flex-col gap-2">
          <Badge variant="outline" className="uppercase text-[11px] font-black tracking-widest w-fit px-3 py-1 h-6 rounded-lg border-primary/20 text-primary bg-primary/5">
            {platform?.name || 'No Platform'}
          </Badge>
          <span className="text-[13px] font-bold text-muted-foreground/60 uppercase tracking-widest ml-1 block max-w-[230px] truncate" title={category?.name || svc.category || 'No Category'}>
            {category?.name || svc.category || 'No Category'}
          </span>
        </div>
      </TableCell>
      <TableCell className="py-4 px-4 hidden lg:table-cell">
        <Badge variant="secondary" className="uppercase text-[11px] font-black tracking-widest whitespace-nowrap px-3 py-1 h-6 rounded-lg bg-muted border border-border text-muted-foreground">
          {provider?.name || 'Unknown'}
        </Badge>
      </TableCell>
      <TableCell className="font-black whitespace-nowrap text-[16px] py-4 px-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-primary font-black">
            {adminCurrency === 'NGN' ? '₦' : adminCurrency === 'USD' ? '$' : `${adminCurrency} `}
            {amountInAdminCurrency(svc.rate_per_1000_base).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          {adminCurrency !== 'USD' && (
            <span className="text-[10px] text-muted-foreground/40 font-black uppercase tracking-widest">
              ${svc.rate_per_1000_base.toFixed(2)} USD
            </span>
          )}
        </div>
      </TableCell>
      <TableCell className="font-bold whitespace-nowrap text-[14px] text-center py-4 px-4 hidden xl:table-cell">
        <div className="flex flex-col items-center gap-0.5">
          <span className="text-foreground font-black text-[16px]">{svc.popularity || 0}</span>
          <span className="text-[9px] text-muted-foreground/40 uppercase font-black tracking-widest">Orders</span>
        </div>
      </TableCell>
      <TableCell className="py-4 px-4 hidden md:table-cell">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-xl border border-border w-fit">
            {svc.health_status === 'Good' && (
              <div className="relative flex h-2 w-2">
                <div className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></div>
                <div className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></div>
              </div>
            )}
            {svc.health_status === 'Fair' && <div className="w-2 h-2 rounded-full bg-amber-500" />}
            {svc.health_status === 'Poor' && <div className="w-2 h-2 rounded-full bg-red-500" />}
            {(!svc.health_status || svc.health_status === 'Unknown') && <div className="w-2 h-2 rounded-full bg-muted-foreground/30" />}
            <span className={`text-[11px] font-black uppercase tracking-widest ${
              svc.health_status === 'Good' ? 'text-green-500' :
              svc.health_status === 'Fair' ? 'text-amber-500' :
              svc.health_status === 'Poor' ? 'text-red-500' :
              'text-muted-foreground/40'
            }`}>
              {(svc.health_status || 'Unknown').toUpperCase()}
            </span>
          </div>
        </div>
      </TableCell>
      <TableCell className="whitespace-nowrap py-4 px-4 hidden sm:table-cell">
        <div className="flex flex-col gap-0.5">
          <span className="font-black text-[15px] text-emerald-500">+{effectiveMarkup.val}%</span>
          {effectiveMarkup.source !== 'service' && (
            <span className="text-[9px] text-muted-foreground/40 uppercase font-black tracking-widest">
              via {effectiveMarkup.source}
            </span>
          )}
        </div>
      </TableCell>
      <TableCell className="py-4 px-4 hidden lg:table-cell">
        {svc.is_active ? (
          <Badge variant="default" className="uppercase text-[10px] font-black px-3 py-1 h-6 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 hover:bg-emerald-500/20 transition-all rounded-lg">Active</Badge>
        ) : (
          <Badge variant="secondary" className="uppercase text-[10px] font-black px-3 py-1 h-6 opacity-40 rounded-lg">Inactive</Badge>
        )}
      </TableCell>
      <TableCell className="text-right py-4 px-4">
        <div className="flex justify-end gap-1.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-within:opacity-100 transition-all duration-500 translate-x-2 group-hover:translate-x-0 focus-within:translate-x-0">
          <Button 
            onClick={() => handleResetHealth(svc.id)} 
            variant="ghost" 
            size="icon" 
            title="Reset Health"
            aria-label={`Reset health for ${svc.name}`}
            className="h-9 w-9 rounded-xl hover:bg-emerald-500/10 hover:text-emerald-500 transition-all active:scale-90"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button 
            onClick={() => handleDuplicate(svc)} 
            variant="ghost" 
            size="icon" 
            title="Duplicate Service"
            aria-label={`Duplicate ${svc.name}`}
            className="h-9 w-9 rounded-xl hover:bg-blue-500/10 hover:text-blue-500 transition-all active:scale-90"
          >
            <Plus className="h-5 w-5" />
          </Button>
          <Button onClick={() => handleOpenEdit(svc)} variant="ghost" size="icon" title="Edit" aria-label={`Edit ${svc.name}`} className="h-9 w-9 rounded-xl hover:bg-primary/10 hover:text-primary transition-all active:scale-90">
            <Pencil className="h-5 w-5" />
          </Button>
          <Button 
            onClick={() => handleDelete(svc.id)} 
            variant="ghost" 
            size="icon" 
            title="Delete"
            aria-label={confirmDeleteId === svc.id ? `Confirm delete ${svc.name}` : `Delete ${svc.name}`}
            className={cn(
              "h-9 w-9 rounded-xl transition-all active:scale-90",
              confirmDeleteId === svc.id 
                ? "bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 w-auto px-4 gap-2" 
                : "hover:bg-destructive/10 hover:text-destructive"
            )}
          >
            <Trash2 className="h-5 w-5" />
            {confirmDeleteId === svc.id && (
              <span className="text-[10px] font-black uppercase tracking-widest">Confirm?</span>
            )}
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
});

ServiceRow.displayName = 'ServiceRow';

type BulkActionType = 'enable' | 'disable' | 'delete';

const BulkActionBar = memo(({
  count,
  label,
  busy,
  onEnable,
  onDisable,
  onDelete,
  onClear
}: {
  count: number;
  label: string;
  busy: BulkActionType | null;
  onEnable: () => void;
  onDisable: () => void;
  onDelete: () => void;
  onClear: () => void;
}) => {
  if (count === 0) return null;

  return (
    <ClientPortal>
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[50] animate-in slide-in-from-bottom-8 duration-500">
        <div className="bg-background/80 backdrop-blur-xl border border-primary/20 rounded-2xl px-4 sm:px-6 py-4 shadow-2xl flex flex-wrap items-center justify-center gap-x-6 gap-y-3 max-w-[calc(100vw-2rem)]">
          <div className="flex flex-col">
            <span className="text-[13px] font-black uppercase tracking-widest text-primary">{count} Selected</span>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Bulk Actions</span>
          </div>
          <div className="w-px h-8 bg-border hidden sm:block" />
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy !== null}
              aria-label={`Enable ${count} selected ${label}`}
              className="h-10 rounded-xl px-4 text-[11px] font-black uppercase tracking-widest border-border hover:bg-emerald-500/10 hover:text-emerald-500 hover:border-emerald-500/20"
              onClick={onEnable}
            >
              {busy === 'enable' ? 'Enabling…' : 'Enable'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={busy !== null}
              aria-label={`Disable ${count} selected ${label}`}
              className="h-10 rounded-xl px-4 text-[11px] font-black uppercase tracking-widest border-border hover:bg-amber-500/10 hover:text-amber-500 hover:border-amber-500/20"
              onClick={onDisable}
            >
              {busy === 'disable' ? 'Disabling…' : 'Disable'}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={busy !== null}
              aria-label={`Delete ${count} selected ${label}`}
              className="h-10 rounded-xl px-4 text-[11px] font-black uppercase tracking-widest shadow-lg shadow-destructive/20"
              onClick={onDelete}
            >
              {busy === 'delete' ? 'Deleting…' : 'Delete'}
            </Button>
          </div>
          <button
            onClick={onClear}
            aria-label="Clear selection"
            className="p-2 hover:bg-muted rounded-full transition-colors"
          >
            <X size={16} className="text-muted-foreground" />
          </button>
        </div>
      </div>
    </ClientPortal>
  );
});

BulkActionBar.displayName = 'BulkActionBar';

export default function ServicesClient({ initialServices, providers, platforms, categories }: ServicesClientProps) {
  const router = useRouter();
  const { currency: adminCurrency } = useCurrency();
  const [_services, _setServices] = useState<Service[]>(initialServices);
  const [fxRates, setFxRates] = useState<any[]>([]);

  useEffect(() => {
    async function fetchRates() {
      const supabase = await createClient();
      const { data } = await supabase.from('fx_rates').select('*');
      if (data) setFxRates(data);
    }
    fetchRates();
  }, []);

  const [localPlatforms, _setLocalPlatforms] = useState<Platform[]>(platforms);
  const [localCategories, _setLocalCategories] = useState<Category[]>(categories);
  const [searchQuery, setSearchQuery] = useState('');
  
  // --- Memoized Lookups ---

  const platformMap = useMemo(() => {
    return localPlatforms.reduce((acc, p) => {
      acc[p.id] = p;
      return acc;
    }, {} as Record<number, Platform>);
  }, [localPlatforms]);

  const categoryMap = useMemo(() => {
    return localCategories.reduce((acc, c) => {
      acc[c.id] = c;
      return acc;
    }, {} as Record<number, Category>);
  }, [localCategories]);

  const providerMap = useMemo(() => {
    return providers.reduce((acc, p) => {
      acc[p.id] = p;
      return acc;
    }, {} as Record<number, SimpleProvider>);
  }, [providers]);

  const fxRateMap = useMemo(() => {
    return fxRates.reduce((acc, r) => {
      acc[r.target_currency] = r.rate;
      return acc;
    }, {} as Record<string, number>);
  }, [fxRates]);

  // --- Memoized Utility Functions ---

  const getEffectiveMarkup = useCallback((svc: Service) => {
    // 1. Service Level
    if (svc.markup_pct && svc.markup_pct > 0) return { val: svc.markup_pct, source: 'service' };
    
    // 2. Category Level
    const cat = svc.category_id ? categoryMap[svc.category_id] : null;
    if (cat && cat.markup_pct && cat.markup_pct > 0) return { val: cat.markup_pct, source: 'category' };
    
    // 3. Platform Level
    const plat = svc.platform_id ? platformMap[svc.platform_id] : null;
    if (plat && plat.markup_pct && plat.markup_pct > 0) return { val: plat.markup_pct, source: 'platform' };
    
    // 4. Provider Level
    const prov = svc.provider_id ? providerMap[svc.provider_id] : null;
    if (prov && prov.markup_pct && prov.markup_pct > 0) return { val: prov.markup_pct, source: 'provider' };
    
    return { val: 0, source: 'none' };
  }, [categoryMap, platformMap, providerMap]);

  const getAmountInAdminCurrency = useCallback((amountUSD: number) => {
    if (adminCurrency === 'USD') return amountUSD;
    
    const rate = fxRateMap[adminCurrency] || (adminCurrency === 'NGN' ? 1500 : 1);
    return amountUSD * rate;
  }, [adminCurrency, fxRateMap]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentService, setCurrentService] = useState<Service | null>(null);
  
  const [isPlatformModalOpen, setIsPlatformModalOpen] = useState(false);
  const [currentPlatform, setCurrentPlatform] = useState<Platform | null>(null);
  
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [currentCategory, setCurrentCategory] = useState<Category | null>(null);
  
  const [formData, setFormData] = useState<Partial<Service>>({});
  const [platformFormData, setPlatformFormData] = useState<Partial<Platform>>({});
  const [categoryFormData, setCategoryFormData] = useState<Partial<Category>>({});
  
  const [loading, setLoading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [mode, setMode] = useState<'manual' | 'automatic'>('manual');
  const [providerServices, setProviderServices] = useState<any[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<number | null>(null);
  
  const [sortField, setSortField] = useState<'name' | 'rate' | 'popularity' | 'speed' | 'sort_order'>('sort_order');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState<null | 'enable' | 'disable' | 'delete'>(null);
  const [selectedPlatformIds, setSelectedPlatformIds] = useState<Set<number>>(new Set());
  const [bulkPlatformBusy, setBulkPlatformBusy] = useState<BulkActionType | null>(null);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<number>>(new Set());
  const [bulkCategoryBusy, setBulkCategoryBusy] = useState<BulkActionType | null>(null);
  const serviceModalRef = useModalDismiss<HTMLDivElement>(isModalOpen, () => setIsModalOpen(false));
  const platformModalRef = useModalDismiss<HTMLDivElement>(isPlatformModalOpen, () => setIsPlatformModalOpen(false));
  const categoryModalRef = useModalDismiss<HTMLDivElement>(isCategoryModalOpen, () => setIsCategoryModalOpen(false));

  const sortedServices = useMemo(() => {
    // Pre-calculate data for O(1) access during sort and render
    const computed = initialServices.map(s => {
      const markup = getEffectiveMarkup(s);
      return {
        ...s,
        effectiveMarkup: markup,
        effectiveRate: s.rate_per_1000_base * (1 + markup.val / 100)
      };
    });

    return computed.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortField === 'rate') {
        comparison = a.effectiveRate - b.effectiveRate;
      } else if (sortField === 'speed') {
        comparison = (a.eta_hint || '').localeCompare(b.eta_hint || '');
      } else if (sortField === 'popularity') {
        comparison = (a.popularity || 0) - (b.popularity || 0);
      } else if (sortField === 'sort_order') {
        comparison = (a.sort_order || 0) - (b.sort_order || 0);
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [initialServices, sortField, sortOrder, getEffectiveMarkup]);

  const toggleSort = useCallback((field: 'name' | 'rate' | 'speed' | 'popularity' | 'sort_order') => {
    setSortOrder(prev => {
      if (sortField === field) {
        return prev === 'asc' ? 'desc' : 'asc';
      }
      return 'asc';
    });
    setSortField(field);
  }, [sortField]);

  const sortedPlatforms = useMemo(() => {
    return [...localPlatforms].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  }, [localPlatforms]);

  const sortedCategories = useMemo(() => {
    return [...localCategories].sort((a, b) => {
      const platA = a.platform_id ? platformMap[a.platform_id]?.name || '' : '';
      const platB = b.platform_id ? platformMap[b.platform_id]?.name || '' : '';
      if (platA !== platB) return platA.localeCompare(platB);
      return (a.sort_order || 0) - (b.sort_order || 0);
    });
  }, [localCategories, platformMap]);

  const handleResetHealth = async (id: number) => {
    if (!confirm('Are you sure you want to reset health status for this service to GOOD?')) return;
    try {
      setLoading(true);
      await resetServiceHealth(id);
      (window as any)?.bpToast?.show?.('Service health reset successfully', 'success');
      router.refresh();
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to reset health', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setCurrentService(null);
    setFormData({
      name: '',
      category: '',
      rate_per_1000_base: 0,
      min_qty: 10,
      max_qty: 10000,
      is_active: true,
      provider_id: providers.length > 0 ? providers[0].id : null,
      provider_service_id: '',
      markup_pct: 0,
      eta_hint: '',
      platform_id: localPlatforms.length > 0 ? localPlatforms[0].id : null,
      category_id: null,
      delivery_time: '',
      popularity: 0,
      icon: '',
      sort_order: 0,
      has_refill: false,
      refill_days: 0,
      has_cancel: false,
      has_drip: false
    });
    setIsModalOpen(true);
    setMode('manual');
    setProviderServices([]);
    setSelectedProvider(providers.length > 0 ? providers[0].id : null);
  };

  const handleOpenPlatformAdd = () => {
    setCurrentPlatform(null);
    setPlatformFormData({ name: '', markup_pct: 0, is_active: true, icon: '', sort_order: 0 });
    setIsPlatformModalOpen(true);
  };

  const handleOpenPlatformEdit = (p: Platform) => {
    setCurrentPlatform(p);
    setPlatformFormData({ ...p });
    setIsPlatformModalOpen(true);
  };

  const handleOpenCategoryAdd = () => {
    setCurrentCategory(null);
    setCategoryFormData({ 
      name: '', 
      markup_pct: 0, 
      is_active: true, 
      default_sort: 'default',
      icon: '',
      sort_order: 0,
      platform_id: localPlatforms.length > 0 ? localPlatforms[0].id : undefined 
    });
    setIsCategoryModalOpen(true);
  };

  const handleOpenCategoryEdit = (c: Category) => {
    setCurrentCategory(c);
    setCategoryFormData({ ...c });
    setIsCategoryModalOpen(true);
  };

  const handleOpenEdit = (service: Service) => {
    setCurrentService(service);
    setFormData({ ...service });
    setIsModalOpen(true);
  };

  const handleDuplicate = (service: Service) => {
    setCurrentService(null);
    setFormData({ 
      ...service, 
      id: undefined as any,
      name: `${service.name} (Copy)`,
      popularity: 0,
      sort_order: (service.sort_order || 0) + 1
    });
    setIsModalOpen(true);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredServices.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredServices.map(s => s.id)));
    }
  };

  const toggleSelectOne = (id: number) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleBulkAction = async (action: 'enable' | 'disable' | 'delete') => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0 || bulkBusy) return;

    if (action === 'delete') {
      const label = ids.length === 1 ? 'service' : 'services';
      if (!confirm(`Are you sure you want to delete ${ids.length} ${label}?`)) return;
    }

    setBulkBusy(action);
    try {
      const result = await bulkServicesAction(ids, action);
      const count = result?.count ?? ids.length;
      const verb = action === 'enable' ? 'Enabled' : action === 'disable' ? 'Disabled' : 'Deleted';
      const label = count === 1 ? 'service' : 'services';
      (window as any)?.bpToast?.show?.(`${verb} ${count} ${label}`, 'success');
      setSelectedIds(new Set());
      router.refresh();
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e?.message || 'Bulk action failed', 'error');
    } finally {
      setBulkBusy(null);
    }
  };

  const toggleSelectAllPlatforms = () => {
    if (selectedPlatformIds.size === sortedPlatforms.length) {
      setSelectedPlatformIds(new Set());
    } else {
      setSelectedPlatformIds(new Set(sortedPlatforms.map(p => p.id)));
    }
  };

  const toggleSelectPlatform = (id: number) => {
    const next = new Set(selectedPlatformIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedPlatformIds(next);
  };

  const handleBulkPlatformAction = async (action: BulkActionType) => {
    const ids = Array.from(selectedPlatformIds);
    if (ids.length === 0 || bulkPlatformBusy) return;

    if (action === 'delete') {
      const label = ids.length === 1 ? 'platform' : 'platforms';
      if (!confirm(`Are you sure you want to delete ${ids.length} ${label}? This will also affect categories and services using it.`)) return;
    }

    setBulkPlatformBusy(action);
    try {
      const result = await bulkPlatformsAction(ids, action);
      const count = result?.count ?? ids.length;
      const verb = action === 'enable' ? 'Enabled' : action === 'disable' ? 'Disabled' : 'Deleted';
      const label = count === 1 ? 'platform' : 'platforms';
      (window as any)?.bpToast?.show?.(`${verb} ${count} ${label}`, 'success');
      setSelectedPlatformIds(new Set());
      router.refresh();
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e?.message || 'Bulk action failed', 'error');
    } finally {
      setBulkPlatformBusy(null);
    }
  };

  const toggleSelectAllCategories = () => {
    if (selectedCategoryIds.size === sortedCategories.length) {
      setSelectedCategoryIds(new Set());
    } else {
      setSelectedCategoryIds(new Set(sortedCategories.map(c => c.id)));
    }
  };

  const toggleSelectCategory = (id: number) => {
    const next = new Set(selectedCategoryIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedCategoryIds(next);
  };

  const handleBulkCategoryAction = async (action: BulkActionType) => {
    const ids = Array.from(selectedCategoryIds);
    if (ids.length === 0 || bulkCategoryBusy) return;

    if (action === 'delete') {
      const label = ids.length === 1 ? 'category' : 'categories';
      if (!confirm(`Are you sure you want to delete ${ids.length} ${label}? This will also affect services using it.`)) return;
    }

    setBulkCategoryBusy(action);
    try {
      const result = await bulkCategoriesAction(ids, action);
      const count = result?.count ?? ids.length;
      const verb = action === 'enable' ? 'Enabled' : action === 'disable' ? 'Disabled' : 'Deleted';
      const label = count === 1 ? 'category' : 'categories';
      (window as any)?.bpToast?.show?.(`${verb} ${count} ${label}`, 'success');
      setSelectedCategoryIds(new Set());
      router.refresh();
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e?.message || 'Bulk action failed', 'error');
    } finally {
      setBulkCategoryBusy(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      setTimeout(() => setConfirmDeleteId(prev => prev === id ? null : prev), 3000);
      return;
    }

    setConfirmDeleteId(null);
    try {
      await deleteService(id);
      router.refresh();
    } catch (e) {
      (window as any)?.bpToast?.show?.('Failed to delete service', 'error');
      console.error(e);
    }
  };

  const handleDeletePlatform = async (id: number) => {
    if (!confirm('Are you sure you want to delete this platform? This will also affect categories and services using it.')) return;
    try {
      setLoading(true);
      await deletePlatform(id);
      (window as any)?.bpToast?.show?.('Platform deleted successfully', 'success');
      router.refresh();
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to delete platform', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCategory = async (id: number) => {
    if (!confirm('Are you sure you want to delete this category? This will also affect services using it.')) return;
    try {
      setLoading(true);
      await deleteCategory(id);
      (window as any)?.bpToast?.show?.('Category deleted successfully', 'success');
      router.refresh();
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to delete category', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate field boundaries (A1)
    if (!formData.name || formData.name.trim().length === 0) {
      (window as any)?.bpToast?.show?.('Service name is required', 'error');
      return;
    }
    if (formData.name.length > 200) {
      (window as any)?.bpToast?.show?.('Service name must be 200 characters or less', 'error');
      return;
    }
    if ((formData.rate_per_1000_base ?? 0) < 0) {
      (window as any)?.bpToast?.show?.('Rate must be non-negative', 'error');
      return;
    }
    if ((formData.rate_per_1000_base ?? 0) > 999999999) {
      (window as any)?.bpToast?.show?.('Rate exceeds maximum limit', 'error');
      return;
    }
    if ((formData.min_qty ?? 1) < 1 || (formData.max_qty ?? 1) < 1) {
      (window as any)?.bpToast?.show?.('Min and Max quantities must be at least 1', 'error');
      return;
    }
    if ((formData.min_qty ?? 1) > (formData.max_qty ?? 1)) {
      (window as any)?.bpToast?.show?.('Min quantity cannot exceed Max quantity', 'error');
      return;
    }
    
    setLoading(true);
    try {
      if (currentService) {
        await updateService(currentService.id, formData);
      } else {
        await createService(formData);
      }
      setIsModalOpen(false);
      router.refresh();
    } catch (e: any) {
      const msg = e.message || 'Failed to save service';
      (window as any)?.bpToast?.show?.(msg, 'error');
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handlePlatformSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate field boundaries (A2)
    if (!platformFormData.name || platformFormData.name.trim().length === 0) {
      (window as any)?.bpToast?.show?.('Platform name is required', 'error');
      return;
    }
    if (platformFormData.name.length > 100) {
      (window as any)?.bpToast?.show?.('Platform name must be 100 characters or less', 'error');
      return;
    }
    if ((platformFormData.markup_pct ?? 0) < 0 || (platformFormData.markup_pct ?? 0) > 100) {
      (window as any)?.bpToast?.show?.('Markup percentage must be between 0 and 100', 'error');
      return;
    }
    
    setLoading(true);
    try {
      if (currentPlatform) {
        await updatePlatform(currentPlatform.id, platformFormData);
      } else {
        await createPlatform(platformFormData);
      }
      setIsPlatformModalOpen(false);
      router.refresh();
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to save platform', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate field boundaries
    if (!categoryFormData.name || categoryFormData.name.trim().length === 0) {
      (window as any)?.bpToast?.show?.('Category name is required', 'error');
      return;
    }
    if (categoryFormData.name.length > 100) {
      (window as any)?.bpToast?.show?.('Category name must be 100 characters or less', 'error');
      return;
    }
    if ((categoryFormData.markup_pct ?? 0) < 0 || (categoryFormData.markup_pct ?? 0) > 100) {
      (window as any)?.bpToast?.show?.('Markup percentage must be between 0 and 100', 'error');
      return;
    }
    
    setLoading(true);
    try {
      if (currentCategory) {
        await updateCategory(currentCategory.id, categoryFormData);
      } else {
        await createCategory(categoryFormData);
      }
      setIsCategoryModalOpen(false);
      router.refresh();
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to save category', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    let val: any = value;
    
    if (type === 'number') {
      // Allow empty string for better UX during typing
      if (value === '') {
        val = '';
      } else {
        val = parseFloat(value);
      }
    } else if (type === 'checkbox') {
        // Cast to HTMLInputElement to access checked property
        val = (e.target as HTMLInputElement).checked;
    }
    
    // Handle specific fields that might need parsing
    if (name === 'provider_id') {
      val = value === '' ? null : parseInt(value) || null;
      setSelectedProvider(val);
    }
    if (name === 'platform_id') val = value === '' ? null : parseInt(value) || null;
    if (name === 'category_id') val = value === '' ? null : parseInt(value) || null;

    setFormData(prev => ({ ...prev, [name]: val }));
  };
  const handleTextAreaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      setFormData(prev => ({ ...prev, [e.target.name]: e.target.checked }));
  };

  const fetchProviderServices = async () => {
    if (!selectedProvider) {
      (window as any)?.bpToast?.show?.('Please select a provider first.', 'error');
      return;
    }
    try {
      setLoading(true);
      const data = await apiGet(`/api/providers/${selectedProvider}/services`);
      setProviderServices(data.services || []);
      if (data.services?.length === 0) {
        (window as any)?.bpToast?.show?.('No services found for this provider', 'info');
      }
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to load provider services', 'error');
    } finally {
      setLoading(false);
    }
  };

  const prefillFromProviderId = async () => {
    if (!selectedProvider || !formData.provider_service_id) {
      (window as any)?.bpToast?.show?.('Select provider and enter provider service ID', 'error');
      return;
    }
    try {
      setLoading(true);
      const data = await apiPost(`/api/providers/${selectedProvider}/services`, {
        provider_service_id: formData.provider_service_id,
      })
      const s = data.service;
      setFormData(prev => ({
        ...prev,
        name: s.name,
        category: s.category,
        rate_per_1000_base: s.rate_per_1000_base,
        min_qty: s.min_qty,
        max_qty: s.max_qty,
        description: s.description || '',
        delivery_time: s.delivery_time || '',
      }));
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to prefill service', 'error');
    } finally {
      setLoading(false);
    }
  };

  const filterQuery = searchQuery.toLowerCase();
  const filteredServices = sortedServices.filter(s =>
    s.name.toLowerCase().includes(filterQuery) ||
    s.id.toString().includes(filterQuery) ||
    (s.provider_service_id && s.provider_service_id.toLowerCase().includes(filterQuery)) ||
    (s.category_id && categoryMap[s.category_id]?.name.toLowerCase().includes(filterQuery)) ||
    (s.platform_id && platformMap[s.platform_id]?.name.toLowerCase().includes(filterQuery))
  );

  return (
    <AdminPageShell 
      title="Services & Structure" 
      subtitle="Manage services, platforms, and categories."
      showStats={false}
      actions={
        <div className="relative w-full md:w-80">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <input
            placeholder="Search services..."
            aria-label="Search services"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-12 bg-muted/50 border border-border rounded-xl pl-12 pr-4 text-[15px] font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
          />
        </div>
      }
    >
      <Tabs defaultValue="services" className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <TabsList className="bg-muted/50 p-1 h-12 rounded-2xl border border-border w-full sm:w-auto overflow-x-auto">
            <TabsTrigger value="services" className="rounded-xl px-6 h-9 text-[11px] font-black uppercase tracking-[0.2em] data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all duration-300">
              <Box className="h-3.5 w-3.5 mr-2" /> Services
            </TabsTrigger>
            <TabsTrigger value="platforms" className="rounded-xl px-6 h-9 text-[11px] font-black uppercase tracking-[0.2em] data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all duration-300">
              <Layers className="h-3.5 w-3.5 mr-2" /> Platforms
            </TabsTrigger>
            <TabsTrigger value="categories" className="rounded-xl px-6 h-9 text-[11px] font-black uppercase tracking-[0.2em] data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all duration-300">
              <Settings className="h-3.5 w-3.5 mr-2" /> Categories
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <TabsContent value="services" className="mt-0 w-full sm:w-auto">
              <Button onClick={handleOpenAdd} className="w-full sm:w-auto gap-3 h-12 px-6 rounded-xl font-black uppercase tracking-[0.2em] text-[11px] bg-primary hover:opacity-90 text-primary-foreground shadow-lg shadow-primary/20 transition-all active:scale-95">
                <Plus className="h-4 w-4" /> Add Service
              </Button>
            </TabsContent>
            <TabsContent value="platforms" className="mt-0 w-full sm:w-auto">
              <Button onClick={handleOpenPlatformAdd} className="w-full sm:w-auto gap-3 h-12 px-6 rounded-xl font-black uppercase tracking-[0.2em] text-[11px] bg-primary hover:opacity-90 text-primary-foreground shadow-lg shadow-primary/20 transition-all active:scale-95">
                <Plus className="h-4 w-4" /> Add Platform
              </Button>
            </TabsContent>
            <TabsContent value="categories" className="mt-0 w-full sm:w-auto">
              <Button onClick={handleOpenCategoryAdd} className="w-full sm:w-auto gap-3 h-12 px-6 rounded-xl font-black uppercase tracking-[0.2em] text-[11px] bg-primary hover:opacity-90 text-primary-foreground shadow-lg shadow-primary/20 transition-all active:scale-95">
                <Plus className="h-4 w-4" /> Add Category
              </Button>
            </TabsContent>
          </div>
        </div>

        <TabsContent value="services">
          <div className="border rounded-lg bg-card overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="w-10 px-4">
                      <input 
                        type="checkbox"
                        aria-label="Select all services"
                        checked={selectedIds.size === filteredServices.length && filteredServices.length > 0}
                        onChange={toggleSelectAll}
                        className="w-5 h-5 rounded-lg border-border bg-muted/50 text-primary focus:ring-primary/20 transition-all cursor-pointer"
                      />
                    </TableHead>
                    <TableHead 
                      className="font-black uppercase text-[13px] tracking-widest whitespace-nowrap h-11 px-4"
                      aria-sort={sortField === 'sort_order' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
                    >
                      <button type="button" onClick={() => toggleSort('sort_order')} className="cursor-pointer hover:text-primary transition-colors">
                        Order {sortField === 'sort_order' && (sortOrder === 'asc' ? '↑' : '↓')}
                      </button>
                    </TableHead>
                    <TableHead 
                      className="font-black uppercase text-[13px] tracking-widest whitespace-nowrap h-11 px-4"
                      aria-sort={sortField === 'name' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
                    >
                      <button type="button" onClick={() => toggleSort('name')} className="cursor-pointer hover:text-primary transition-colors">
                        Name {sortField === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
                      </button>
                    </TableHead>
                    <TableHead 
                      className="font-black uppercase text-[13px] tracking-widest whitespace-nowrap h-11 px-4 hidden md:table-cell"
                      aria-sort={sortField === 'speed' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
                    >
                      <button type="button" onClick={() => toggleSort('speed')} className="cursor-pointer hover:text-primary transition-colors">
                        Platform/Category {sortField === 'speed' && (sortOrder === 'asc' ? '↑' : '↓')}
                      </button>
                    </TableHead>
                    <TableHead className="font-black uppercase text-[13px] tracking-widest whitespace-nowrap h-11 px-4 hidden lg:table-cell">Provider</TableHead>
                    <TableHead 
                      className="font-black uppercase text-[13px] tracking-widest whitespace-nowrap h-11 px-4"
                      aria-sort={sortField === 'rate' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
                    >
                      <button type="button" onClick={() => toggleSort('rate')} className="cursor-pointer hover:text-primary transition-colors">
                        Rate (Base) {sortField === 'rate' && (sortOrder === 'asc' ? '↑' : '↓')}
                      </button>
                    </TableHead>
                    <TableHead 
                      className="font-black uppercase text-[13px] tracking-widest whitespace-nowrap h-11 px-4 hidden xl:table-cell"
                      aria-sort={sortField === 'popularity' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
                    >
                      <button type="button" onClick={() => toggleSort('popularity')} className="cursor-pointer hover:text-primary transition-colors">
                        Popularity {sortField === 'popularity' && (sortOrder === 'asc' ? '↑' : '↓')}
                      </button>
                    </TableHead>
                    <TableHead className="font-black uppercase text-[13px] tracking-widest whitespace-nowrap h-11 px-4 hidden md:table-cell">Health</TableHead>
                    <TableHead className="font-black uppercase text-[13px] tracking-widest whitespace-nowrap h-11 px-4 hidden sm:table-cell">Markup</TableHead>
                    <TableHead className="font-black uppercase text-[13px] tracking-widest whitespace-nowrap h-11 px-4 hidden lg:table-cell">Status</TableHead>
                    <TableHead className="font-black uppercase text-[13px] tracking-widest text-right h-11 px-4">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredServices.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={12} className="py-16 text-center">
                        <p className="text-[13px] font-black uppercase tracking-widest text-muted-foreground">No services found</p>
                        <p className="text-sm text-muted-foreground/60 mt-2">
                          {searchQuery ? `Nothing matches "${searchQuery}".` : 'Add your first service to get started.'}
                        </p>
                      </TableCell>
                    </TableRow>
                  ) : filteredServices.map((svc) => (
                    <ServiceRow
                      key={svc.id}
                      svc={svc}
                      adminCurrency={adminCurrency}
                      platform={svc.platform_id ? platformMap[svc.platform_id] : undefined}
                      category={svc.category_id ? categoryMap[svc.category_id] : undefined}
                      provider={svc.provider_id ? providerMap[svc.provider_id] : undefined}
                      amountInAdminCurrency={getAmountInAdminCurrency}
                      effectiveMarkup={(svc as any).effectiveMarkup}
                      handleOpenEdit={handleOpenEdit}
                      handleDuplicate={handleDuplicate}
                      handleDelete={handleDelete}
                      handleResetHealth={handleResetHealth}
                      confirmDeleteId={confirmDeleteId}
                      isSelected={selectedIds.has(svc.id)}
                      onToggleSelect={toggleSelectOne}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
          
          <BulkActionBar
            count={selectedIds.size}
            label="services"
            busy={bulkBusy}
            onEnable={() => handleBulkAction('enable')}
            onDisable={() => handleBulkAction('disable')}
            onDelete={() => handleBulkAction('delete')}
            onClear={() => setSelectedIds(new Set())}
          />
        </TabsContent>

        <TabsContent value="platforms">
          <div className="border rounded-lg bg-card overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="w-10 px-4">
                    <input
                      type="checkbox"
                      aria-label="Select all platforms"
                      checked={selectedPlatformIds.size === sortedPlatforms.length && sortedPlatforms.length > 0}
                      onChange={toggleSelectAllPlatforms}
                      className="w-5 h-5 rounded-lg border-border bg-muted/50 text-primary focus:ring-primary/20 transition-all cursor-pointer"
                    />
                  </TableHead>
                  <TableHead className="font-black uppercase text-[13px] tracking-widest w-20 px-4 h-11">Order</TableHead>
                  <TableHead className="font-black uppercase text-[13px] tracking-widest px-4 h-11">Name</TableHead>
                  <TableHead className="font-black uppercase text-[13px] tracking-widest px-4 h-11">Default Markup</TableHead>
                  <TableHead className="font-black uppercase text-[13px] tracking-widest px-4 h-11">Status</TableHead>
                  <TableHead className="font-black uppercase text-[13px] tracking-widest text-right px-4 h-11">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedPlatforms.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-16 text-center">
                      <p className="text-[13px] font-black uppercase tracking-widest text-muted-foreground">No platforms yet</p>
                      <p className="text-sm text-muted-foreground/60 mt-2">Create a platform to organise your services.</p>
                    </TableCell>
                  </TableRow>
                ) : sortedPlatforms.map((p) => (
                  <TableRow key={p.id} className={cn("group hover:bg-muted/30 transition-colors border-border", selectedPlatformIds.has(p.id) && "bg-primary/5 hover:bg-primary/10")}>
                    <TableCell className="w-10 px-4">
                      <input
                        type="checkbox"
                        aria-label={`Select platform ${p.name}`}
                        checked={selectedPlatformIds.has(p.id)}
                        onChange={() => toggleSelectPlatform(p.id)}
                        className="w-5 h-5 rounded-lg border-border bg-muted/50 text-primary focus:ring-primary/20 transition-all cursor-pointer"
                      />
                    </TableCell>
                    <TableCell className="font-mono text-[14px] text-primary font-black px-4 py-2.5">#{p.sort_order || 0}</TableCell>
                    <TableCell className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center text-lg border border-border overflow-hidden relative">
                          {p.icon && resolveIcon(p.icon) ? (
                            <Image src={resolveIcon(p.icon)!} alt="" fill className="object-cover" />
                          ) : (
                            <span>{p.icon || '✨'}</span>
                          )}
                        </div>
                        <span className="font-bold text-[15px]">{p.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-black text-green-600 text-[15px] px-4 py-2.5">+{p.markup_pct}%</TableCell>
                    <TableCell className="px-4 py-2.5">
                      {p.is_active ? (
                        <Badge variant="default" className="uppercase text-[10px] font-black px-3 py-1 h-6 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-lg">Active</Badge>
                      ) : (
                        <Badge variant="secondary" className="uppercase text-[10px] font-black px-3 py-1 h-6 opacity-40 rounded-lg">Inactive</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right px-4 py-1.5">
                      <div className="flex justify-end gap-0.5 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
                        <Button onClick={() => handleOpenPlatformEdit(p)} aria-label={`Edit platform ${p.name}`} variant="ghost" size="icon" className="h-8 w-8 rounded-md hover:bg-primary/10 hover:text-primary">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button onClick={() => handleDeletePlatform(p.id)} aria-label={`Delete platform ${p.name}`} variant="ghost" size="icon" className="h-8 w-8 rounded-md hover:bg-destructive/10 hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          </div>

          <BulkActionBar
            count={selectedPlatformIds.size}
            label="platforms"
            busy={bulkPlatformBusy}
            onEnable={() => handleBulkPlatformAction('enable')}
            onDisable={() => handleBulkPlatformAction('disable')}
            onDelete={() => handleBulkPlatformAction('delete')}
            onClear={() => setSelectedPlatformIds(new Set())}
          />
        </TabsContent>

        <TabsContent value="categories">
          <div className="border rounded-lg bg-card overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="w-10 px-4">
                    <input
                      type="checkbox"
                      aria-label="Select all categories"
                      checked={selectedCategoryIds.size === sortedCategories.length && sortedCategories.length > 0}
                      onChange={toggleSelectAllCategories}
                      className="w-5 h-5 rounded-lg border-border bg-muted/50 text-primary focus:ring-primary/20 transition-all cursor-pointer"
                    />
                  </TableHead>
                  <TableHead className="font-black uppercase text-[12px] tracking-widest w-20 px-4 h-11">Order</TableHead>
                  <TableHead className="font-black uppercase text-[12px] tracking-widest px-4 h-11">Name</TableHead>
                  <TableHead className="font-black uppercase text-[12px] tracking-widest px-4 h-11">Platform</TableHead>
                  <TableHead className="font-black uppercase text-[12px] tracking-widest px-4 h-11">Default Markup</TableHead>
                  <TableHead className="font-black uppercase text-[12px] tracking-widest text-right px-4 h-11">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedCategories.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-16 text-center">
                      <p className="text-[13px] font-black uppercase tracking-widest text-muted-foreground">No categories yet</p>
                      <p className="text-sm text-muted-foreground/60 mt-2">Create a category to group related services.</p>
                    </TableCell>
                  </TableRow>
                ) : sortedCategories.map((c) => (
                  <TableRow key={c.id} className={cn("group hover:bg-muted/30 transition-colors border-border", selectedCategoryIds.has(c.id) && "bg-primary/5 hover:bg-primary/10")}>
                    <TableCell className="w-10 px-4">
                      <input
                        type="checkbox"
                        aria-label={`Select category ${c.name}`}
                        checked={selectedCategoryIds.has(c.id)}
                        onChange={() => toggleSelectCategory(c.id)}
                        className="w-5 h-5 rounded-lg border-border bg-muted/50 text-primary focus:ring-primary/20 transition-all cursor-pointer"
                      />
                    </TableCell>
                    <TableCell className="font-mono text-[13px] text-primary font-black px-4 py-2.5">#{c.sort_order || 0}</TableCell>
                    <TableCell className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center text-lg border border-border overflow-hidden relative">
                          {c.icon && resolveIcon(c.icon) ? (
                            <Image src={resolveIcon(c.icon)!} alt="" fill className="object-cover" />
                          ) : (
                            <span>{c.icon || '✨'}</span>
                          )}
                        </div>
                        <span className="font-bold text-[14px]">{c.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-2.5">
                      <Badge variant="outline" className="uppercase text-[11px] font-black tracking-tighter px-2 py-0.5 h-6 border-primary/20 text-primary">
                        {c.platform_id ? platformMap[c.platform_id]?.name || 'N/A' : 'N/A'}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-black text-green-600 text-[14px] px-4 py-2.5">+{c.markup_pct}%</TableCell>
                    <TableCell className="text-right px-4 py-1.5">
                      <div className="flex justify-end gap-0.5 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
                        <Button onClick={() => handleOpenCategoryEdit(c)} aria-label={`Edit category ${c.name}`} variant="ghost" size="icon" className="h-8 w-8 rounded-md hover:bg-primary/10 hover:text-primary">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button onClick={() => handleDeleteCategory(c.id)} aria-label={`Delete category ${c.name}`} variant="ghost" size="icon" className="h-8 w-8 rounded-md hover:bg-destructive/10 hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          </div>

          <BulkActionBar
            count={selectedCategoryIds.size}
            label="categories"
            busy={bulkCategoryBusy}
            onEnable={() => handleBulkCategoryAction('enable')}
            onDisable={() => handleBulkCategoryAction('disable')}
            onDelete={() => handleBulkCategoryAction('delete')}
            onClear={() => setSelectedCategoryIds(new Set())}
          />
        </TabsContent>
      </Tabs>

      {isModalOpen && (
        <ClientPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-md animate-in fade-in duration-300"
            onMouseDown={(e) => { if (e.target === e.currentTarget) setIsModalOpen(false); }}
          >
          <div ref={serviceModalRef} className="bg-background w-full h-full sm:h-auto sm:max-h-[95vh] sm:max-w-5xl sm:rounded-[2rem] shadow-2xl flex flex-col overflow-hidden border-none sm:border border-border animate-in slide-in-from-bottom-12 duration-500">
            <div className="flex justify-between items-center p-6 sm:p-8 border-b border-border bg-muted/20 shrink-0">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Box className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black uppercase tracking-tight text-foreground">{currentService ? 'Edit Service' : 'Add Service'}</h2>
                    <p className="text-[13px] font-bold text-muted-foreground uppercase tracking-widest">
                      {currentService ? `Service ID: ${currentService.id}` : 'Configure your new service'}
                    </p>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)} 
                aria-label="Close dialog"
                className="group relative p-2.5 bg-muted/50 hover:bg-muted rounded-xl transition-all active:scale-90 border border-border"
              >
                <X size={20} className="text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-8 custom-scrollbar">
              {mode === 'automatic' && providerServices.length > 0 && (
                <div className="mb-8 space-y-3">
                  <div className="flex items-center gap-2 px-1">
                    <Layers className="w-4 h-4 text-primary" />
                    <span className="text-[11px] font-black uppercase tracking-[0.2em] text-primary">Provider Services Available</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 max-h-[220px] overflow-y-auto p-2 rounded-2xl border border-border bg-muted/30">
                    {providerServices.map((s) => (
                      <button
                        key={`${s.provider_service_id}-${s.name}`}
                        type="button"
                        onClick={() =>
                          setFormData(prev => ({
                            ...prev,
                            name: s.name,
                            category: s.category,
                            rate_per_1000_base: s.rate_per_1000_base,
                            min_qty: s.min_qty,
                            max_qty: s.max_qty,
                            description: s.description || '',
                            delivery_time: s.delivery_time || '',
                            provider_service_id: s.provider_service_id,
                          }))
                        }
                        className="w-full text-left p-4 rounded-xl hover:bg-muted/50 border border-border transition-all group active:scale-[0.98] hover:border-primary/20"
                      >
                        <div className="flex justify-between items-start gap-4">
                          <span className="font-bold text-[14px] leading-tight group-hover:text-primary transition-colors">{s.name}</span>
                          <span className="text-[10px] font-black font-mono text-primary bg-primary/10 px-2 py-1 rounded-lg shrink-0">ID: {s.provider_service_id}</span>
                        </div>
                        <div className="flex flex-wrap gap-x-3 gap-y-1.5 mt-2.5 items-center">
                          <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">{s.category}</span>
                          <div className="w-1 h-1 rounded-full bg-border"></div>
                          <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">${s.rate_per_1000_base}/1k</span>
                          {s.delivery_time && (
                            <>
                              <div className="w-1 h-1 rounded-full bg-border"></div>
                              <span className="text-[10px] font-black text-primary uppercase tracking-widest">{s.delivery_time}</span>
                            </>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-8">
                {/* Configuration Mode */}
                <div className="p-3 rounded-2xl bg-muted/30 border border-border">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="flex bg-muted/50 p-1 rounded-xl border border-border flex-1 sm:flex-none">
                      <button
                        type="button"
                        onClick={() => setMode('manual')}
                        className={`flex-1 sm:flex-none px-6 py-2 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all ${mode === 'manual' ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20' : 'text-muted-foreground hover:text-foreground'}`}
                      >
                        Manual
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode('automatic')}
                        className={`flex-1 sm:flex-none px-6 py-2 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all ${mode === 'automatic' ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20' : 'text-muted-foreground hover:text-foreground'}`}
                      >
                        Automatic
                      </button>
                    </div>
                    {mode === 'automatic' && (
                      <Button
                        type="button"
                        onClick={fetchProviderServices}
                        variant="outline"
                        disabled={loading}
                        className="h-11 px-6 rounded-xl text-[11px] font-black uppercase tracking-widest border-border bg-muted/50 hover:bg-muted transition-all active:scale-95"
                      >
                        <Download size={14} className="mr-2 text-primary" /> Load from Provider
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-6">
                  <div className="col-span-1 sm:col-span-2 space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Service Name</label>
                    <input
                      name="name"
                      aria-label="Service Name"
                      value={formData.name || ''}
                      onChange={handleChange}
                      required
                      placeholder="e.g. Instagram Followers [Real & Fast]"
                      className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none placeholder:text-muted-foreground/20"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Platform</label>
                    <div className="relative">
                      <select
                        name="platform_id"
                        aria-label="Platform"
                        value={formData.platform_id || ''}
                        onChange={handleChange}
                        className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none appearance-none cursor-pointer"
                      >
                        <option value="">Select Platform</option>
                        {localPlatforms.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                        <Layers size={16} />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Category</label>
                    <div className="relative">
                      <select
                        name="category_id"
                        aria-label="Category"
                        value={formData.category_id || ''}
                        onChange={handleChange}
                        className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none appearance-none cursor-pointer"
                      >
                        <option value="">Select Category</option>
                        {localCategories
                          .filter(c => !formData.platform_id || c.platform_id === formData.platform_id)
                          .map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                      </select>
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                        <Box size={16} />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex justify-between items-center ml-1">
                      <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">Rate ($ / 1k)</label>
                      <label className="flex items-center gap-2 cursor-pointer group">
                        <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/40 group-hover:text-blue-500 transition-colors">Lock Price</span>
                        <div className="relative inline-flex items-center">
                          <input
                            type="checkbox"
                            name="is_price_locked"
                            checked={formData.is_price_locked || false}
                            onChange={handleCheckboxChange}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4 bg-white/5 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-muted-foreground/40 after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-blue-600 peer-checked:after:bg-white"></div>
                        </div>
                      </label>
                    </div>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500 font-black text-[15px]">$</span>
                      <input
                        type="number"
                        step="0.0001"
                        name="rate_per_1000_base"
                        aria-label="Rate ($ / 1k)"
                        value={formData.rate_per_1000_base ?? ''}
                        onChange={handleChange}
                        required
                        className={`w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl pl-10 pr-4 text-[15px] font-mono font-bold focus:ring-2 transition-all outline-none ${formData.is_price_locked ? 'text-blue-400 border-blue-500/20 focus:ring-blue-500/20 focus:border-blue-500/40' : 'text-emerald-500 focus:ring-emerald-500/20 focus:border-emerald-500/40'}`}
                      />
                    </div>
                    {formData.is_price_locked && (
                      <p className="text-[9px] font-bold text-blue-500/60 uppercase tracking-widest ml-1">Manual price enabled • Sync ignored</p>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Markup %</label>
                    <div className="relative">
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-primary font-black text-[15px]">%</span>
                      <input
                        type="number"
                        step="0.01"
                        name="markup_pct"
                        aria-label="Markup %"
                        value={formData.markup_pct ?? ''}
                        onChange={handleChange}
                        className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-mono font-bold text-primary focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none"
                      />
                    </div>
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <ProfitEstimator 
                      baseRate={formData.rate_per_1000_base || 0} 
                      markup={formData.markup_pct || 0} 
                      currency={adminCurrency} 
                      fxRates={fxRateMap}
                    />
                  </div>

                  <ImagePicker 
                    label="Service Icon"
                    value={formData.icon || ''}
                    onChange={(url) => setFormData(prev => ({ ...prev, icon: url }))}
                  />

                  <div className="space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Sort Order</label>
                    <input
                      type="number"
                      name="sort_order"
                      aria-label="Sort Order"
                      value={formData.sort_order ?? ''}
                      onChange={handleChange}
                      placeholder="e.g. 10"
                      className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-mono focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Popularity Weight</label>
                    <input
                      type="number"
                      name="popularity"
                      aria-label="Popularity Weight"
                      value={formData.popularity ?? ''}
                      onChange={handleChange}
                      placeholder="e.g. 100"
                      className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-mono focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Min Qty</label>
                    <input
                      type="number"
                      name="min_qty"
                      aria-label="Min Qty"
                      value={formData.min_qty ?? ''}
                      onChange={handleChange}
                      required
                      className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-mono focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Max Qty</label>
                    <input
                      type="number"
                      name="max_qty"
                      aria-label="Max Qty"
                      value={formData.max_qty ?? ''}
                      onChange={handleChange}
                      required
                      className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-mono focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Refill Days (0=No Exp)</label>
                    <input
                      type="number"
                      name="refill_days"
                      aria-label="Refill Days (0=No Exp)"
                      value={formData.refill_days ?? 0}
                      onChange={handleChange}
                      className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-mono focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Provider</label>
                    <div className="relative">
                      <select
                        name="provider_id"
                        aria-label="Provider"
                        value={formData.provider_id || ''}
                        onChange={handleChange}
                        className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none appearance-none cursor-pointer"
                      >
                        <option value="">Select Provider</option>
                        {providers.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                        <Box size={16} />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Provider Service ID</label>
                    <div className="flex gap-2">
                      <input
                        name="provider_service_id"
                        aria-label="Provider Service ID"
                        value={formData.provider_service_id || ''}
                        onChange={handleChange}
                        required
                        className="flex-1 h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-mono focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none"
                      />
                      <button
                        type="button"
                        onClick={prefillFromProviderId}
                        className="h-12 px-5 rounded-xl bg-muted/50 hover:bg-muted border border-border text-[11px] font-black uppercase tracking-widest transition-all active:scale-95 hover:border-primary/30 hover:text-primary"
                      >
                        Prefill
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await prefillFromProviderId();
                          setFormData(prev => ({ ...prev, category_id: null }));
                        }}
                        className="h-12 px-5 rounded-xl bg-primary/10 hover:bg-primary/20 border border-primary/20 text-[11px] font-black uppercase tracking-widest transition-all active:scale-95 text-primary"
                        title="Prefill and automatically create category if it doesn't exist"
                      >
                        Prefill & Auto-Category
                      </button>
                    </div>
                  </div>

                  <div className="col-span-1 sm:col-span-2 space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Delivery Time</label>
                    <input
                      name="delivery_time"
                      aria-label="Delivery Time"
                      value={formData.delivery_time || ''}
                      onChange={handleChange}
                      placeholder="e.g. 0-24 hours"
                      className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none placeholder:text-muted-foreground/20"
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2 space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">ETA Hint</label>
                    <input
                      name="eta_hint"
                      aria-label="ETA Hint"
                      value={formData.eta_hint || ''}
                      onChange={handleChange}
                      placeholder="e.g. Instant - 1 hour"
                      className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none placeholder:text-muted-foreground/20"
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2 space-y-2.5">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Description</label>
                    <textarea
                      name="description"
                      aria-label="Description"
                      value={formData.description || ''}
                      onChange={handleTextAreaChange}
                      rows={3}
                      placeholder="Details shown to users in the bot..."
                      className="w-full bg-muted/30 border border-border rounded-2xl p-4 text-[15px] font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none placeholder:text-muted-foreground/20 resize-none min-h-[120px]"
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAdvanced(!showAdvanced)}
                      className="flex items-center gap-3 text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/40 hover:text-primary transition-all group"
                    >
                      <div className={`p-2 rounded-lg bg-muted/50 group-hover:bg-primary/10 transition-all ${showAdvanced ? 'rotate-90 text-primary' : ''}`}>
                        <Settings className="w-4 h-4" />
                      </div>
                      Advanced Configuration
                      <div className="flex-1 h-px bg-border ml-2 group-hover:bg-primary/20 transition-all" />
                    </button>
                  </div>

                  {showAdvanced && (
                    <div className="col-span-1 sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6 animate-in slide-in-from-top-4 duration-500">
                      <div className="space-y-2.5">
                        <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Form Type</label>
                        <select
                          name="type"
                          aria-label="Form Type"
                          value={formData.type || 'Default'}
                          onChange={handleChange}
                          className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none appearance-none cursor-pointer"
                        >
                          {[
                            'Default',
                            'Custom Comments',
                            'Mentions Hashtag',
                            'Mentions User Followers',
                            'Mentions Media Likers',
                            'SEO',
                            'Subscriptions',
                            'Polls',
                            'Web Traffic'
                          ].map(t => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-2.5">
                        <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Required Fields (comma-separated)</label>
                        <input
                          type="text"
                          name="required_fields"
                          aria-label="Required Fields (comma-separated)"
                          value={formData.required_fields?.join(', ') || ''}
                          onChange={(e) => setFormData({ ...formData, required_fields: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                          placeholder="e.g. link, quantity, comments"
                          className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none placeholder:text-muted-foreground/20"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-2 space-y-2.5">
                        <div className="flex items-center justify-between px-1">
                          <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">Extra Parameters (JSON)</label>
                          <span className="text-[10px] text-blue-500/50 font-mono">{"{ \"key\": \"value\" }"}</span>
                        </div>
                        <textarea
                          name="extra_parameters"
                          aria-label="Extra Parameters (JSON)"
                          value={JSON.stringify(formData.extra_parameters || {}, null, 2)}
                          onChange={(e) => {
                            try {
                              const val = JSON.parse(e.target.value);
                              setFormData({ ...formData, extra_parameters: val });
                            } catch (e) {}
                          }}
                          rows={3}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-2xl p-4 text-[13px] font-mono focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none placeholder:text-muted-foreground/20 resize-none"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-2 space-y-2.5">
                        <div className="flex items-center justify-between px-1">
                          <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">Field Labels (JSON)</label>
                          <span className="text-[10px] text-blue-500/50 font-mono">{"{ \"field\": \"Label\" }"}</span>
                        </div>
                        <textarea
                          name="field_labels"
                          aria-label="Field Labels (JSON)"
                          value={JSON.stringify(formData.field_labels || {}, null, 2)}
                          onChange={(e) => {
                            try {
                              const val = JSON.parse(e.target.value);
                              setFormData({ ...formData, field_labels: val });
                            } catch (e) {}
                          }}
                          rows={3}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-2xl p-4 text-[13px] font-mono focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none placeholder:text-muted-foreground/20 resize-none"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-2 space-y-2.5">
                        <div className="flex items-center justify-between px-1">
                          <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">Field Descriptions (JSON)</label>
                          <span className="text-[10px] text-blue-500/50 font-mono">{"{ \"field\": \"Description...\" }"}</span>
                        </div>
                        <textarea
                          name="field_descriptions"
                          aria-label="Field Descriptions (JSON)"
                          value={JSON.stringify(formData.field_descriptions || {}, null, 2)}
                          onChange={(e) => {
                            try {
                              const val = JSON.parse(e.target.value);
                              setFormData({ ...formData, field_descriptions: val });
                            } catch (e) {}
                          }}
                          rows={3}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-2xl p-4 text-[13px] font-mono focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none placeholder:text-muted-foreground/20 resize-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-8 border-t border-white/5">
                  <div className="flex flex-wrap items-center gap-6">
                    <label className="group flex items-center gap-3 cursor-pointer">
                      <div className="relative">
                        <input
                          type="checkbox"
                          id="is_active"
                          name="is_active"
                          checked={formData.is_active || false}
                          onChange={handleCheckboxChange}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-white/5 rounded-full border border-white/10 peer-checked:bg-blue-600 peer-checked:border-blue-500 transition-all duration-300"></div>
                        <div className="absolute top-1 left-1 w-4 h-4 bg-muted-foreground rounded-full transition-all duration-300 peer-checked:translate-x-5 peer-checked:bg-white"></div>
                      </div>
                      <span className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground group-hover:text-white transition-colors">Active</span>
                    </label>

                    <label className="group flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        id="has_refill"
                        name="has_refill"
                        checked={formData.has_refill || false}
                        onChange={handleCheckboxChange}
                        className="w-5 h-5 rounded-lg border-white/10 bg-white/5 text-blue-600 focus:ring-blue-500/20 transition-all cursor-pointer"
                      />
                      <span className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground group-hover:text-white transition-colors">Refill</span>
                    </label>

                    <label className="group flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        id="has_cancel"
                        name="has_cancel"
                        checked={formData.has_cancel || false}
                        onChange={handleCheckboxChange}
                        className="w-5 h-5 rounded-lg border-white/10 bg-white/5 text-blue-600 focus:ring-blue-500/20 transition-all cursor-pointer"
                      />
                      <span className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground group-hover:text-white transition-colors">Cancel</span>
                    </label>

                    <label className="group flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        id="has_drip"
                        name="has_drip"
                        checked={formData.has_drip || false}
                        onChange={handleCheckboxChange}
                        className="w-5 h-5 rounded-lg border-white/10 bg-white/5 text-blue-600 focus:ring-blue-500/20 transition-all cursor-pointer"
                      />
                      <span className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground group-hover:text-white transition-colors">Drip</span>
                    </label>
                  </div>

                  <div className="flex gap-3 w-full sm:w-auto">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setIsModalOpen(false)}
                      className="flex-1 sm:flex-none h-12 px-8 rounded-xl font-black uppercase tracking-[0.2em] text-[11px] hover:bg-white/5 transition-all"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={loading}
                      className="flex-1 sm:flex-none h-12 px-10 rounded-xl font-black uppercase tracking-[0.2em] text-[11px] bg-blue-600 hover:bg-blue-500 text-white shadow-[0_0_20px_rgba(37,99,235,0.3)] transition-all active:scale-95 disabled:opacity-50"
                    >
                      {loading ? 'Saving...' : currentService ? 'Update Service' : 'Create Service'}
                    </Button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      </ClientPortal>
      )}

      {/* Platform Modal */}
      {isPlatformModalOpen && (
        <ClientPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-md animate-in fade-in duration-300"
            onMouseDown={(e) => { if (e.target === e.currentTarget) setIsPlatformModalOpen(false); }}
          >
          <div ref={platformModalRef} className="bg-[#0A0A0B] w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-[480px] sm:rounded-[2.5rem] shadow-[0_0_50px_-12px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden border-none sm:border border-white/10 animate-in slide-in-from-bottom-12 duration-500">
            <div className="flex justify-between items-center p-8 sm:p-10 border-b border-white/5 bg-gradient-to-b from-white/[0.02] to-transparent shrink-0">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                    <Layers className="h-5 w-5 text-blue-500" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black uppercase tracking-tight text-white">{currentPlatform ? 'Edit Platform' : 'New Platform'}</h2>
                    <p className="text-[13px] font-bold text-muted-foreground uppercase tracking-widest">Configure service platforms</p>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setIsPlatformModalOpen(false)} 
                aria-label="Close dialog"
                className="group relative p-2.5 bg-white/5 hover:bg-white/10 rounded-xl transition-all active:scale-90 border border-white/5"
              >
                <X size={18} className="text-muted-foreground group-hover:text-white transition-colors" />
              </button>
            </div>
            <form onSubmit={handlePlatformSubmit} className="p-8 sm:p-10 space-y-8 flex-1 min-h-0 overflow-y-auto">
              <div className="space-y-2.5">
                <label htmlFor="platform-name" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Platform Name</label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500 pointer-events-none">
                    <Layers className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <input
                    id="platform-name"
                    name="name"
                    value={platformFormData.name || ''}
                    onChange={(e) => setPlatformFormData(prev => ({ ...prev, name: e.target.value }))}
                    required
                    placeholder="e.g. Instagram"
                    className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl pl-11 pr-4 text-[15px] font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <ImagePicker 
                  label="Icon"
                  value={platformFormData.icon || ''}
                  onChange={(url) => setPlatformFormData(prev => ({ ...prev, icon: url }))}
                />
                <div className="space-y-2.5">
                  <label htmlFor="platform-sort-order" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Sort Order</label>
                  <div className="relative group">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500 pointer-events-none">
                      <Settings className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <input
                      id="platform-sort-order"
                      name="sort_order"
                      type="number"
                      value={platformFormData.sort_order ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? '' : parseInt(e.target.value);
                        setPlatformFormData(prev => ({ ...prev, sort_order: val as any }));
                      }}
                      className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl pl-11 pr-4 text-[15px] font-mono focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-2.5">
                <label htmlFor="platform-markup" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Default Markup %</label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500 pointer-events-none">
                    <Coins className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <input
                    id="platform-markup"
                    name="markup_pct"
                    type="number"
                    step="0.01"
                    value={platformFormData.markup_pct ?? ''}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : parseFloat(e.target.value);
                      setPlatformFormData(prev => ({ ...prev, markup_pct: val as any }));
                    }}
                    required
                    className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl pl-11 pr-12 text-[15px] font-mono font-bold text-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none"
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-500 font-black text-[13px]">%</div>
                </div>
              </div>
              <div className="pt-4 space-y-4">
                <label className="group flex items-center gap-3 cursor-pointer">
                  <div className="relative">
                    <input
                      type="checkbox"
                      id="platform_is_active"
                      name="is_active"
                      checked={platformFormData.is_active ?? true}
                      onChange={(e) => setPlatformFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-white/5 rounded-full border border-white/10 peer-checked:bg-blue-600 peer-checked:border-blue-500 transition-all duration-300"></div>
                    <div className="absolute top-1 left-1 w-4 h-4 bg-muted-foreground rounded-full transition-all duration-300 peer-checked:translate-x-5 peer-checked:bg-white"></div>
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground group-hover:text-white transition-colors">Active Platform</span>
                </label>
              </div>

              <div className="pt-4 flex gap-3">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setIsPlatformModalOpen(false)} 
                  className="flex-1 h-12 rounded-xl font-black uppercase tracking-[0.2em] text-[11px] hover:bg-white/5 active:scale-95"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading} 
                  className="flex-1 h-12 px-6 rounded-xl font-black uppercase tracking-[0.2em] text-[11px] bg-blue-600 hover:bg-blue-500 text-white shadow-[0_0_20px_rgba(37,99,235,0.3)] transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  {loading ? 'Saving...' : 'Save Platform'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </ClientPortal>
      )}

      {/* Category Modal */}
      {isCategoryModalOpen && (
        <ClientPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-md animate-in fade-in duration-300"
            onMouseDown={(e) => { if (e.target === e.currentTarget) setIsCategoryModalOpen(false); }}
          >
          <div ref={categoryModalRef} className="bg-[#0A0A0B] w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-[480px] sm:rounded-[2.5rem] shadow-[0_0_50px_-12px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden border-none sm:border border-white/10 animate-in slide-in-from-bottom-12 duration-500">
            <div className="flex justify-between items-center p-8 sm:p-10 border-b border-white/5 bg-gradient-to-b from-white/[0.02] to-transparent shrink-0">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                    <Settings className="h-5 w-5 text-blue-500" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black uppercase tracking-tight text-white">{currentCategory ? 'Edit Category' : 'New Category'}</h2>
                    <p className="text-[13px] font-bold text-muted-foreground uppercase tracking-widest">Group your services</p>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setIsCategoryModalOpen(false)} 
                aria-label="Close dialog"
                className="group relative p-2.5 bg-white/5 hover:bg-white/10 rounded-xl transition-all active:scale-90 border border-white/5"
              >
                <X size={18} className="text-muted-foreground group-hover:text-white transition-colors" />
              </button>
            </div>
            <form onSubmit={handleCategorySubmit} className="p-8 sm:p-10 space-y-8 flex-1 min-h-0 overflow-y-auto">
              <div className="space-y-2.5">
                <label htmlFor="category-platform" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Platform</label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500 pointer-events-none">
                    <Layers className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <select
                    id="category-platform"
                    name="platform_id"
                    value={categoryFormData.platform_id || ''}
                    onChange={(e) => setCategoryFormData(prev => ({ ...prev, platform_id: parseInt(e.target.value) }))}
                    required
                    className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl pl-11 pr-12 text-[15px] font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none appearance-none cursor-pointer"
                  >
                    <option value="">Select Platform</option>
                    {localPlatforms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground group-focus-within:text-blue-500 transition-colors">
                    <Layers className="h-4 w-4" />
                  </div>
                </div>
              </div>
              <div className="space-y-2.5">
                <label htmlFor="category-name" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Category Name</label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500 pointer-events-none">
                    <Settings className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <input
                    id="category-name"
                    name="name"
                    value={categoryFormData.name || ''}
                    onChange={(e) => setCategoryFormData(prev => ({ ...prev, name: e.target.value }))}
                    required
                    placeholder="e.g. Real Likes"
                    className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl pl-11 pr-4 text-[15px] font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <ImagePicker 
                  label="Category Icon"
                  value={categoryFormData.icon || ''}
                  onChange={(url) => setCategoryFormData(prev => ({ ...prev, icon: url }))}
                />
                <div className="space-y-2.5">
                  <label htmlFor="category-sort-order" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Sort Order</label>
                  <div className="relative group">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500 pointer-events-none">
                      <Settings className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <input
                      id="category-sort-order"
                      name="sort_order"
                      type="number"
                      value={categoryFormData.sort_order ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? '' : parseInt(e.target.value);
                        setCategoryFormData(prev => ({ ...prev, sort_order: val as any }));
                      }}
                      className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl pl-11 pr-4 text-[15px] font-mono focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <label htmlFor="category-markup" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Markup %</label>
                  <div className="relative group">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500 pointer-events-none">
                      <Coins className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <input
                      id="category-markup"
                      name="markup_pct"
                      type="number"
                      step="0.01"
                      value={categoryFormData.markup_pct ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? '' : parseFloat(e.target.value);
                        setCategoryFormData(prev => ({ ...prev, markup_pct: val as any }));
                      }}
                      required
                      className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl px-4 text-[15px] font-mono font-bold text-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none"
                    />
                  </div>
                </div>
                <div className="space-y-2.5">
                  <label htmlFor="category-default-sort" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Default Sort</label>
                  <div className="relative">
                    <select
                      id="category-default-sort"
                      name="default_sort"
                      value={categoryFormData.default_sort || 'default'}
                      onChange={(e) => setCategoryFormData(prev => ({ ...prev, default_sort: e.target.value }))}
                      required
                      className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none appearance-none cursor-pointer"
                    >
                      <option value="default">Default</option>
                      <option value="id">ID</option>
                      <option value="price_asc">Price Asc</option>
                      <option value="price_desc">Price Desc</option>
                      <option value="popularity">Popularity</option>
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                      <ChevronDown size={16} />
                    </div>
                  </div>
                </div>
              </div>
              <div className="pt-4 flex gap-3">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setIsCategoryModalOpen(false)} 
                  className="flex-1 h-12 rounded-xl font-black uppercase tracking-[0.2em] text-[11px] hover:bg-white/5 transition-all"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading} 
                  className="flex-1 h-12 px-6 rounded-xl font-black uppercase tracking-[0.2em] text-[11px] bg-blue-600 hover:bg-blue-500 text-white shadow-[0_0_20px_rgba(37,99,235,0.3)] transition-all active:scale-95"
                >
                  {loading ? 'Saving...' : 'Save Category'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </ClientPortal>
      )}
    </AdminPageShell>
  );
}
