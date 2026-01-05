'use client';

import { useState, useEffect } from 'react';
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createService, updateService, deleteService } from '@/features/services/actions';
import { createPlatform, updatePlatform, deletePlatform } from '@/features/platforms/actions';
import { createCategory, updateCategory, deleteCategory } from '@/features/categories/actions';
import { Pencil, Trash2, Plus, X, Download, Settings, Layers, Box } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/api/client';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { Button } from '@/components/ui/button';
import { Service, SimpleProvider, ServicesClientProps, Platform, Category } from '@/lib/shared/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrency } from '@/features/admin/context/CurrencyContext';
import { createClient } from '@/lib/supabase/client';

export default function ServicesClient({ initialServices, providers, platforms, categories }: ServicesClientProps) {
  const { currency: adminCurrency } = useCurrency();
  const [services, setServices] = useState<Service[]>(initialServices);
  const [fxRates, setFxRates] = useState<any[]>([]);

  useEffect(() => {
    async function fetchRates() {
      const supabase = createClient();
      const { data } = await supabase.from('fx_rates').select('*');
      if (data) setFxRates(data);
    }
    fetchRates();
  }, []);
  const [localPlatforms, setLocalPlatforms] = useState<Platform[]>(platforms);
  const [localCategories, setLocalCategories] = useState<Category[]>(categories);
  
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
  const [mode, setMode] = useState<'manual' | 'automatic'>('manual');
  const [providerServices, setProviderServices] = useState<any[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<number | null>(null);
  
  const [sortField, setSortField] = useState<'name' | 'rate' | 'popularity' | 'speed' | 'sort_order'>('sort_order');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const sortedServices = [...initialServices].sort((a, b) => {
    let comparison = 0;
    if (sortField === 'name') {
      comparison = a.name.localeCompare(b.name);
    } else if (sortField === 'rate') {
      const priceA = a.rate_per_1000_base * (1 + getEffectiveMarkup(a).val / 100);
      const priceB = b.rate_per_1000_base * (1 + getEffectiveMarkup(b).val / 100);
      comparison = priceA - priceB;
    } else if (sortField === 'speed') {
      comparison = (a.eta_hint || '').localeCompare(b.eta_hint || '');
    } else if (sortField === 'popularity') {
      comparison = (a.popularity || 0) - (b.popularity || 0);
    } else if (sortField === 'sort_order') {
      comparison = (a.sort_order || 0) - (b.sort_order || 0);
    }
    return sortOrder === 'asc' ? comparison : -comparison;
  });

  const toggleSort = (field: 'name' | 'rate' | 'speed' | 'popularity' | 'sort_order') => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Update local state when props change (e.g. after revalidate)
  // Actually, revalidatePath will refresh the server component, which passes new props.
  // But we need to sync props to state if we want optimistic updates or just use props directly if we don't care about optimistic.
  // Using props directly is safer for now, but we are in a client component.
  // Next.js server actions revalidatePath will reload the page content.
  // So we can just use `initialServices` as the source of truth if we trust the refresh.
  // However, usually we might want to useEffect to update state if props change.
  // For simplicity, let's just use `initialServices` directly for rendering, unless we implement optimistic updates.
  // But wait, if I use `initialServices` directly, I don't need `useState` for services unless I'm filtering/sorting locally.
  
  // Let's use `initialServices` for rendering.

  const getEffectiveMarkup = (svc: Service) => {
    // 1. Service Level
    if (svc.markup_pct && svc.markup_pct > 0) return { val: svc.markup_pct, source: 'service' };
    
    // 2. Category Level
    const cat = localCategories.find(c => c.id === svc.category_id);
    if (cat && cat.markup_pct && cat.markup_pct > 0) return { val: cat.markup_pct, source: 'category' };
    
    // 3. Platform Level
    const plat = localPlatforms.find(p => p.id === svc.platform_id);
    if (plat && plat.markup_pct && plat.markup_pct > 0) return { val: plat.markup_pct, source: 'platform' };
    
    // 4. Provider Level
    const prov = providers.find(p => p.id === svc.provider_id);
    if (prov && prov.markup_pct && prov.markup_pct > 0) return { val: prov.markup_pct, source: 'provider' };
    
    return { val: 0, source: 'none' };
  };

  const getAmountInAdminCurrency = (amountUSD: number) => {
    if (adminCurrency === 'USD') return amountUSD;
    
    if (adminCurrency === 'NGN') {
      const ngnRate = fxRates.find(r => r.target_currency === 'NGN')?.rate || 1500;
      return amountUSD * ngnRate;
    }

    const rate = fxRates.find(r => r.target_currency === adminCurrency)?.rate || 1;
    return amountUSD * rate;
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

  const handleDelete = async (id: number) => {
    if (confirm('Are you sure you want to delete this service?')) {
      try {
        await deleteService(id);
      } catch (e) {
        alert('Failed to delete service');
        console.error(e);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (currentService) {
        await updateService(currentService.id, formData);
      } else {
        await createService(formData);
      }
      setIsModalOpen(false);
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
    setLoading(true);
    try {
      if (currentPlatform) {
        await updatePlatform(currentPlatform.id, platformFormData);
      } else {
        await createPlatform(platformFormData);
      }
      setIsPlatformModalOpen(false);
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to save platform', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (currentCategory) {
        await updateCategory(currentCategory.id, categoryFormData);
      } else {
        await createCategory(categoryFormData);
      }
      setIsCategoryModalOpen(false);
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
    if (name === 'provider_id' && value !== '') val = parseInt(value) || null;
    if (name === 'platform_id' && value !== '') val = parseInt(value) || null;
    if (name === 'category_id' && value !== '') val = parseInt(value) || null;
    if (name === 'provider_id') setSelectedProvider(val);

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
      alert('Please select a provider first.');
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
      alert('Select provider and enter provider service ID');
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

  return (
    <AdminPageShell 
      title="Services & Structure" 
      subtitle="Manage services, platforms, and categories."
    >
      <Tabs defaultValue="services" className="space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <TabsList className="bg-muted/50 p-0.5 h-7 rounded-md">
            <TabsTrigger value="services" className="rounded-sm px-3 h-6 text-[9px] font-black uppercase tracking-widest data-[state=active]:bg-background data-[state=active]:shadow-sm">
              <Box className="h-3 w-3 mr-1" /> Services
            </TabsTrigger>
            <TabsTrigger value="platforms" className="rounded-sm px-3 h-6 text-[9px] font-black uppercase tracking-widest data-[state=active]:bg-background data-[state=active]:shadow-sm">
              <Layers className="h-3 w-3 mr-1" /> Platforms
            </TabsTrigger>
            <TabsTrigger value="categories" className="rounded-sm px-3 h-6 text-[9px] font-black uppercase tracking-widest data-[state=active]:bg-background data-[state=active]:shadow-sm">
              <Settings className="h-3 w-3 mr-1" /> Categories
            </TabsTrigger>
          </TabsList>

          <TabsContent value="services" className="mt-0">
            <Button onClick={handleOpenAdd} className="gap-1.5 h-7 px-3 rounded-md font-black uppercase tracking-widest text-[9px]">
              <Plus className="h-3 w-3" /> Add Service
            </Button>
          </TabsContent>
          <TabsContent value="platforms" className="mt-0">
            <Button onClick={handleOpenPlatformAdd} className="gap-1.5 h-7 px-3 rounded-md font-black uppercase tracking-widest text-[9px]">
              <Plus className="h-3 w-3" /> Add Platform
            </Button>
          </TabsContent>
          <TabsContent value="categories" className="mt-0">
            <Button onClick={handleOpenCategoryAdd} className="gap-1.5 h-7 px-3 rounded-md font-black uppercase tracking-widest text-[9px]">
              <Plus className="h-3 w-3" /> Add Category
            </Button>
          </TabsContent>
        </div>

        <TabsContent value="services">
          <div className="border rounded-lg bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead 
                      className="font-black uppercase text-[7px] tracking-widest whitespace-nowrap cursor-pointer hover:text-blue-500 h-8"
                      onClick={() => toggleSort('sort_order')}
                    >
                      Order {sortField === 'sort_order' && (sortOrder === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead 
                      className="font-black uppercase text-[7px] tracking-widest whitespace-nowrap cursor-pointer hover:text-blue-500 h-8"
                      onClick={() => toggleSort('name')}
                    >
                      Name {sortField === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead 
                      className="font-black uppercase text-[7px] tracking-widest whitespace-nowrap cursor-pointer hover:text-blue-500 h-8"
                      onClick={() => toggleSort('speed')}
                    >
                      Platform/Category {sortField === 'speed' && (sortOrder === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead className="font-black uppercase text-[7px] tracking-widest whitespace-nowrap h-8">Provider</TableHead>
                    <TableHead 
                      className="font-black uppercase text-[7px] tracking-widest whitespace-nowrap cursor-pointer hover:text-blue-500 h-8"
                      onClick={() => toggleSort('rate')}
                    >
                      Rate (Base) {sortField === 'rate' && (sortOrder === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead 
                      className="font-black uppercase text-[7px] tracking-widest whitespace-nowrap cursor-pointer hover:text-blue-500 h-8"
                      onClick={() => toggleSort('popularity')}
                    >
                      Popularity {sortField === 'popularity' && (sortOrder === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead className="font-black uppercase text-[7px] tracking-widest whitespace-nowrap h-8">Health</TableHead>
                    <TableHead className="font-black uppercase text-[7px] tracking-widest whitespace-nowrap h-8">Markup</TableHead>
                    <TableHead className="font-black uppercase text-[7px] tracking-widest whitespace-nowrap h-8">Status</TableHead>
                    <TableHead className="font-black uppercase text-[7px] tracking-widest text-right h-8">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedServices.map((svc) => (
                    <TableRow key={svc.id} className="group hover:bg-muted/5 transition-colors">
                      <TableCell className="font-mono text-[8px] text-muted-foreground whitespace-nowrap py-1.5">
                        <div className="flex flex-col">
                          <span className="font-black text-blue-500">#{svc.sort_order || 0}</span>
                          <span className="text-[6px] opacity-60">ID: {svc.id}</span>
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[160px] py-1.5">
                        <div className="flex items-center gap-1.5">
                          {svc.icon && <span className="text-sm">{svc.icon}</span>}
                          <span className="font-bold text-[10px] leading-tight">{svc.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap py-1.5">
                        <div className="flex flex-col gap-0.5">
                          <Badge variant="outline" className="uppercase text-[6px] font-black tracking-tighter w-fit px-1 py-0 h-3.5 border-blue-500/20 text-blue-600">
                            {localPlatforms.find(p => p.id === svc.platform_id)?.name || 'No Platform'}
                          </Badge>
                          <span className="text-[8px] font-medium text-muted-foreground/80">
                            {localCategories.find(c => c.id === svc.category_id)?.name || svc.category || 'No Category'}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="py-1.5">
                        <Badge variant="secondary" className="uppercase text-[6px] font-black tracking-tighter whitespace-nowrap px-1 py-0 h-3.5">
                          {providers.find(p => p.id === svc.provider_id)?.name || 'Unknown'}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-black whitespace-nowrap text-[10px] py-1.5">
                        <div className="flex flex-col">
                          <span className="text-blue-600/90">
                            {adminCurrency === 'NGN' ? '₦' : adminCurrency === 'USD' ? '$' : `${adminCurrency} `}
                            {getAmountInAdminCurrency(svc.rate_per_1000_base).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          {adminCurrency !== 'USD' && (
                            <span className="text-[6px] text-muted-foreground/50 font-black uppercase tracking-widest">
                              ${svc.rate_per_1000_base.toFixed(2)} USD
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-bold whitespace-nowrap text-[9px] text-center py-1.5">{svc.popularity || 0}</TableCell>
                      <TableCell className="py-1.5">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-1">
                            {svc.health_status === 'Good' && <div className="w-1 h-1 rounded-full bg-green-500" />}
                            {svc.health_status === 'Fair' && <div className="w-1 h-1 rounded-full bg-amber-500" />}
                            {svc.health_status === 'Poor' && <div className="w-1 h-1 rounded-full bg-red-500" />}
                            {(!svc.health_status || svc.health_status === 'Unknown') && <div className="w-1 h-1 rounded-full bg-muted-foreground/30" />}
                            <span className={`text-[7px] font-black uppercase tracking-widest ${
                              svc.health_status === 'Good' ? 'text-green-500' :
                              svc.health_status === 'Fair' ? 'text-amber-500' :
                              svc.health_status === 'Poor' ? 'text-red-500' :
                              'text-muted-foreground/40'
                            }`}>
                              {svc.health_status || 'Unknown'}
                            </span>
                          </div>
                          {svc.health_metrics && svc.health_metrics.sample_size > 0 && (
                            <div className="flex flex-col gap-0">
                              <span className="text-[6px] text-muted-foreground/60 font-black uppercase tracking-widest">
                                {Math.round(svc.health_metrics.success_rate)}% SUCC
                              </span>
                              <span className="text-[6px] text-muted-foreground/60 font-black uppercase tracking-widest">
                                {Math.round(svc.health_metrics.avg_completion_time)}m AVG
                              </span>
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap py-1.5">
                        <div className="flex flex-col">
                          <span className="font-black text-[10px] text-green-600">+{getEffectiveMarkup(svc).val}%</span>
                          {getEffectiveMarkup(svc).source !== 'service' && (
                            <span className="text-[6px] text-muted-foreground/60 uppercase font-black tracking-widest">
                              via {getEffectiveMarkup(svc).source}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-1.5">
                        {svc.is_active ? (
                          <Badge variant="default" className="uppercase text-[6px] font-black px-1 py-0 h-3.5 bg-green-500 hover:bg-green-600">Active</Badge>
                        ) : (
                          <Badge variant="secondary" className="uppercase text-[6px] font-black px-1 py-0 h-3.5">Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right py-1.5">
                        <div className="flex justify-end gap-0.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                          <Button onClick={() => handleOpenEdit(svc)} variant="ghost" size="icon" className="h-6 w-6 rounded-md hover:bg-blue-500/10 hover:text-blue-500">
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button onClick={() => handleDelete(svc.id)} variant="ghost" size="icon" className="h-6 w-6 rounded-md hover:bg-red-500/10 hover:text-red-500">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="platforms">
          <div className="border rounded-lg bg-card overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="font-black uppercase text-[7px] tracking-widest w-16 px-4 h-8">Order</TableHead>
                  <TableHead className="font-black uppercase text-[7px] tracking-widest px-4 h-8">Name</TableHead>
                  <TableHead className="font-black uppercase text-[7px] tracking-widest px-4 h-8">Default Markup</TableHead>
                  <TableHead className="font-black uppercase text-[7px] tracking-widest text-right px-4 h-8">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...localPlatforms].sort((a,b) => (a.sort_order || 0) - (b.sort_order || 0)).map((p) => (
                  <TableRow key={p.id} className="group hover:bg-muted/5 transition-colors">
                    <TableCell className="font-mono text-[8px] text-blue-500 font-black px-4 py-1.5">#{p.sort_order || 0}</TableCell>
                    <TableCell className="px-4 py-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm">{p.icon || '✨'}</span>
                        <span className="font-bold text-[10px]">{p.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-black text-green-600 text-[10px] px-4 py-1.5">+{p.markup_pct}%</TableCell>
                    <TableCell className="text-right px-4 py-1.5">
                      <div className="flex justify-end gap-0.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                        <Button onClick={() => handleOpenPlatformEdit(p)} variant="ghost" size="icon" className="h-6 w-6 rounded-md hover:bg-blue-500/10 hover:text-blue-500">
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button onClick={() => deletePlatform(p.id)} variant="ghost" size="icon" className="h-6 w-6 rounded-md hover:bg-red-500/10 hover:text-red-500">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="categories">
          <div className="border rounded-lg bg-card overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="font-black uppercase text-[7px] tracking-widest w-16 px-4 h-8">Order</TableHead>
                  <TableHead className="font-black uppercase text-[7px] tracking-widest px-4 h-8">Name</TableHead>
                  <TableHead className="font-black uppercase text-[7px] tracking-widest px-4 h-8">Platform</TableHead>
                  <TableHead className="font-black uppercase text-[7px] tracking-widest px-4 h-8">Default Markup</TableHead>
                  <TableHead className="font-black uppercase text-[7px] tracking-widest text-right px-4 h-8">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...localCategories]
                  .sort((a,b) => {
                    const platA = localPlatforms.find(p => p.id === a.platform_id)?.name || '';
                    const platB = localPlatforms.find(p => p.id === b.platform_id)?.name || '';
                    if (platA !== platB) return platA.localeCompare(platB);
                    return (a.sort_order || 0) - (b.sort_order || 0);
                  })
                  .map((c) => (
                  <TableRow key={c.id} className="group hover:bg-muted/5 transition-colors">
                    <TableCell className="font-mono text-[8px] text-blue-500 font-black px-4 py-1.5">#{c.sort_order || 0}</TableCell>
                    <TableCell className="px-4 py-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm">{c.icon || '✨'}</span>
                        <span className="font-bold text-[10px]">{c.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-1.5">
                      <Badge variant="outline" className="uppercase text-[6px] font-black tracking-tighter px-1 py-0 h-3.5 border-blue-500/20 text-blue-600">
                        {localPlatforms.find(p => p.id === c.platform_id)?.name || 'N/A'}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-black text-green-600 text-[10px] px-4 py-1.5">+{c.markup_pct}%</TableCell>
                    <TableCell className="text-right px-4 py-1.5">
                      <div className="flex justify-end gap-0.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                        <Button onClick={() => handleOpenCategoryEdit(c)} variant="ghost" size="icon" className="h-6 w-6 rounded-md hover:bg-blue-500/10 hover:text-blue-500">
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button onClick={() => deleteCategory(c.id)} variant="ghost" size="icon" className="h-6 w-6 rounded-md hover:bg-red-500/10 hover:text-red-500">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-background w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-4xl sm:rounded-xl shadow-2xl flex flex-col overflow-hidden border-none sm:border border-white/10 animate-in slide-in-from-bottom-4 duration-300">
            <div className="flex justify-between items-center p-4 sm:p-5 border-b border-white/5 bg-muted/30">
              <div>
                <h2 className="text-base font-black uppercase tracking-tight">{currentService ? 'Edit Service' : 'Add Service'}</h2>
                <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">
                  {currentService ? `ID: ${currentService.id}` : 'Configure your new service'}
                </p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)} 
                className="p-1.5 hover:bg-white/10 rounded-full transition-all active:scale-90"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 custom-scrollbar">
              {mode === 'automatic' && providerServices.length > 0 && (
                <div className="mb-4 space-y-2">
                  <label className="text-[8px] font-black uppercase tracking-[0.2em] text-blue-500 ml-1">Provider Services</label>
                  <div className="grid grid-cols-1 gap-1 max-h-[160px] overflow-y-auto p-1 rounded-lg border border-white/5 bg-muted/20">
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
                        className="w-full text-left p-2 rounded-md hover:bg-white/5 border border-transparent hover:border-white/10 transition-all group active:scale-[0.99]"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <span className="font-bold text-[10px] leading-tight group-hover:text-blue-400 transition-colors">{s.name}</span>
                          <span className="text-[7px] font-black font-mono text-muted-foreground bg-white/5 px-1 py-0.5 rounded shrink-0">ID: {s.provider_service_id}</span>
                        </div>
                        <div className="flex flex-wrap gap-x-2 gap-y-0.5 mt-1 items-center">
                          <span className="text-[7px] font-black uppercase tracking-widest text-muted-foreground">{s.category}</span>
                          <div className="w-0.5 h-0.5 rounded-full bg-white/10"></div>
                          <span className="text-[7px] font-black text-green-500 uppercase tracking-widest">${s.rate_per_1000_base}/1k</span>
                          {s.delivery_time && (
                            <>
                              <div className="w-0.5 h-0.5 rounded-full bg-white/10"></div>
                              <span className="text-[7px] font-black text-blue-500 uppercase tracking-widest">{s.delivery_time}</span>
                            </>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Configuration Mode */}
                <div className="p-2 rounded-lg bg-muted/20 border border-white/5">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                    <div className="flex bg-background/50 p-0.5 rounded-md border border-white/5 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => setMode('manual')}
                        className={`flex-1 sm:flex-none px-2.5 py-1 rounded-sm text-[8px] font-black uppercase tracking-widest transition-all ${mode === 'manual' ? 'bg-blue-600 text-white shadow-sm' : 'text-muted-foreground hover:text-white'}`}
                      >
                        Manual
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode('automatic')}
                        className={`flex-1 sm:flex-none px-2.5 py-1 rounded-sm text-[8px] font-black uppercase tracking-widest transition-all ${mode === 'automatic' ? 'bg-blue-600 text-white shadow-sm' : 'text-muted-foreground hover:text-white'}`}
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
                        className="w-full sm:w-auto h-7 rounded-md text-[8px] font-black uppercase tracking-widest border-white/10"
                      >
                        <Download size={10} className="mr-1" /> Load from Provider
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
                  <div className="col-span-1 sm:col-span-2 space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Service Name</label>
                    <input
                      name="name"
                      value={formData.name || ''}
                      onChange={handleChange}
                      required
                      placeholder="e.g. Instagram Followers [Real & Fast]"
                      className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none placeholder:text-muted-foreground/30"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Platform</label>
                    <select
                      name="platform_id"
                      value={formData.platform_id || ''}
                      onChange={handleChange}
                      className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none appearance-none"
                    >
                      <option value="">Select Platform</option>
                      {localPlatforms.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Category</label>
                    <select
                      name="category_id"
                      value={formData.category_id || ''}
                      onChange={handleChange}
                      className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none appearance-none"
                    >
                      <option value="">Select Category</option>
                      {localCategories
                        .filter(c => !formData.platform_id || c.platform_id === formData.platform_id)
                        .map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Rate ($ / 1k)</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                      <input
                        type="number"
                        step="0.0001"
                        name="rate_per_1000_base"
                        value={formData.rate_per_1000_base || 0}
                        onChange={handleChange}
                        required
                        className="w-full h-8 bg-muted/50 border border-white/5 rounded-md pl-6 pr-3 text-xs font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Markup %</label>
                    <div className="relative">
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">%</span>
                      <input
                      type="number"
                      step="0.01"
                      name="markup_pct"
                      value={formData.markup_pct ?? 0}
                      onChange={handleChange}
                      className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                    />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Icon (Emoji)</label>
                    <input
                      name="icon"
                      value={formData.icon || ''}
                      onChange={handleChange}
                      placeholder="e.g. 🔥"
                      className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-base focus:ring-1 focus:ring-blue-500 transition-all outline-none placeholder:text-muted-foreground/30"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Sort Order</label>
                    <input
                      type="number"
                      name="sort_order"
                      value={formData.sort_order || 0}
                      onChange={handleChange}
                      placeholder="e.g. 10"
                      className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Popularity (Weight)</label>
                    <input
                      type="number"
                      name="popularity"
                      value={formData.popularity || 0}
                      onChange={handleChange}
                      placeholder="e.g. 100"
                      className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Min Qty</label>
                    <input
                      type="number"
                      name="min_qty"
                      value={formData.min_qty || 0}
                      onChange={handleChange}
                      required
                      className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Max Qty</label>
                    <input
                      type="number"
                      name="max_qty"
                      value={formData.max_qty || 0}
                      onChange={handleChange}
                      required
                      className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Provider</label>
                    <select
                      name="provider_id"
                      value={formData.provider_id || ''}
                      onChange={handleChange}
                      className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none appearance-none"
                    >
                      <option value="">Select Provider</option>
                      {providers.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Provider Svc ID</label>
                    <div className="flex gap-2">
                      <input
                        name="provider_service_id"
                        value={formData.provider_service_id || ''}
                        onChange={handleChange}
                        required
                        className="flex-1 h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                      />
                      <button
                        type="button"
                        onClick={prefillFromProviderId}
                        className="h-8 px-3 rounded-md bg-white/5 hover:bg-white/10 border border-white/5 text-[8px] font-black uppercase tracking-widest transition-all active:scale-95"
                      >
                        Prefill
                      </button>
                    </div>
                  </div>

                  <div className="col-span-1 sm:col-span-2 space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Delivery Time</label>
                    <input
                      name="delivery_time"
                      value={formData.delivery_time || ''}
                      onChange={handleChange}
                      placeholder="e.g. 0-24 hours"
                      className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none placeholder:text-muted-foreground/30"
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2 space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">ETA Hint</label>
                    <input
                      name="eta_hint"
                      value={formData.eta_hint || ''}
                      onChange={handleChange}
                      placeholder="e.g. Instant - 1 hour"
                      className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none placeholder:text-muted-foreground/30"
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2 space-y-1.5">
                    <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Description</label>
                    <textarea
                      name="description"
                      value={formData.description || ''}
                      onChange={handleTextAreaChange}
                      rows={2}
                      placeholder="Details shown to users in the bot..."
                      className="w-full bg-muted/50 border border-white/5 rounded-md p-3 text-xs font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none placeholder:text-muted-foreground/30 resize-none"
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAdvanced(!showAdvanced)}
                      className="flex items-center gap-2 text-[8px] font-black uppercase tracking-widest text-muted-foreground hover:text-white transition-colors group"
                    >
                      <Settings className={`w-2.5 h-2.5 transition-transform duration-300 ${showAdvanced ? 'rotate-90' : ''}`} />
                      Advanced Configuration
                      <div className="flex-1 h-px bg-white/5 ml-2" />
                    </button>
                  </div>

                  {showAdvanced && (
                    <>
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Form Type</label>
                        <select
                          name="type"
                          value={formData.type || 'Default'}
                          onChange={handleChange}
                          className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none appearance-none"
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

                      <div className="col-span-1 sm:col-span-2 space-y-1.5">
                        <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground ml-1">Required Fields (comma-separated)</label>
                        <input
                          type="text"
                          name="required_fields"
                          value={formData.required_fields?.join(', ') || ''}
                          onChange={(e) => setFormData({ ...formData, required_fields: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                          placeholder="e.g. link, quantity, comments"
                          className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-xs font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none placeholder:text-muted-foreground/30"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-2 space-y-1.5">
                        <div className="flex items-center justify-between ml-1">
                          <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">Extra Parameters (JSON)</label>
                          <span className="text-[8px] text-muted-foreground/50 font-mono">{"{ \"key\": \"value\" }"}</span>
                        </div>
                        <textarea
                          name="extra_parameters"
                          value={JSON.stringify(formData.extra_parameters || {}, null, 2)}
                          onChange={(e) => {
                            try {
                              const val = JSON.parse(e.target.value);
                              setFormData({ ...formData, extra_parameters: val });
                            } catch (e) {}
                          }}
                          rows={2}
                          className="w-full bg-muted/50 border border-white/5 rounded-md p-3 text-xs font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none placeholder:text-muted-foreground/30 resize-none"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-2 space-y-1.5">
                        <div className="flex items-center justify-between ml-1">
                          <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">Field Labels (JSON)</label>
                          <span className="text-[8px] text-muted-foreground/50 font-mono">{"{ \"field\": \"Label\" }"}</span>
                        </div>
                        <textarea
                          name="field_labels"
                          value={JSON.stringify(formData.field_labels || {}, null, 2)}
                          onChange={(e) => {
                            try {
                              const val = JSON.parse(e.target.value);
                              setFormData({ ...formData, field_labels: val });
                            } catch (e) {}
                          }}
                          rows={2}
                          className="w-full bg-muted/50 border border-white/5 rounded-md p-3 text-xs font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none placeholder:text-muted-foreground/30 resize-none"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-2 space-y-1.5">
                        <div className="flex items-center justify-between ml-1">
                          <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">Field Descriptions (JSON)</label>
                          <span className="text-[8px] text-muted-foreground/50 font-mono">{"{ \"field\": \"Description...\" }"}</span>
                        </div>
                        <textarea
                          name="field_descriptions"
                          value={JSON.stringify(formData.field_descriptions || {}, null, 2)}
                          onChange={(e) => {
                            try {
                              const val = JSON.parse(e.target.value);
                              setFormData({ ...formData, field_descriptions: val });
                            } catch (e) {}
                          }}
                          rows={2}
                          className="w-full bg-muted/50 border border-white/5 rounded-md p-3 text-xs font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none placeholder:text-muted-foreground/30 resize-none"
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/5">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        id="is_active"
                        name="is_active"
                        checked={formData.is_active || false}
                        onChange={handleCheckboxChange}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-muted rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-blue-600"></div>
                      <label htmlFor="is_active" className="ml-1.5 text-[8px] font-black uppercase tracking-widest cursor-pointer select-none text-muted-foreground">
                        Active
                      </label>
                    </div>

                    <div className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        id="has_refill"
                        name="has_refill"
                        checked={formData.has_refill || false}
                        onChange={handleCheckboxChange}
                        className="w-3 h-3 rounded border-white/10 bg-muted/50 text-blue-600 focus:ring-blue-500"
                      />
                      <label htmlFor="has_refill" className="text-[8px] font-black uppercase tracking-widest cursor-pointer select-none text-muted-foreground">Refill</label>
                    </div>

                    <div className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        id="has_cancel"
                        name="has_cancel"
                        checked={formData.has_cancel || false}
                        onChange={handleCheckboxChange}
                        className="w-3 h-3 rounded border-white/10 bg-muted/50 text-blue-600 focus:ring-blue-500"
                      />
                      <label htmlFor="has_cancel" className="text-[8px] font-black uppercase tracking-widest cursor-pointer select-none text-muted-foreground">Cancel</label>
                    </div>

                    <div className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        id="has_drip"
                        name="has_drip"
                        checked={formData.has_drip || false}
                        onChange={handleCheckboxChange}
                        className="w-3 h-3 rounded border-white/10 bg-muted/50 text-blue-600 focus:ring-blue-500"
                      />
                      <label htmlFor="has_drip" className="text-[8px] font-black uppercase tracking-widest cursor-pointer select-none text-muted-foreground">Drip</label>
                    </div>
                  </div>

                  <div className="flex gap-2 w-full sm:w-auto">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setIsModalOpen(false)}
                      className="flex-1 sm:flex-none h-8 px-4 rounded-md font-black uppercase tracking-widest text-[9px]"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={loading}
                      className="flex-1 sm:flex-none h-8 px-6 rounded-md font-black uppercase tracking-widest text-[9px] shadow-lg shadow-blue-600/10"
                    >
                      {loading ? 'Saving...' : currentService ? 'Update' : 'Create'}
                    </Button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Platform Modal */}
      {isPlatformModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-background w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-[340px] sm:rounded-lg shadow-2xl flex flex-col overflow-hidden border-none sm:border border-white/10 animate-in slide-in-from-bottom-4 duration-300">
            <div className="flex justify-between items-center p-3 sm:p-4 border-b border-white/5 bg-muted/30">
              <div>
                <h2 className="text-sm font-black uppercase tracking-tight">{currentPlatform ? 'Edit Platform' : 'New Platform'}</h2>
                <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">Configure service platforms</p>
              </div>
              <button 
                onClick={() => setIsPlatformModalOpen(false)} 
                className="p-1 hover:bg-white/10 rounded-full transition-all active:scale-90"
              >
                <X size={14} />
              </button>
            </div>
            <form onSubmit={handlePlatformSubmit} className="p-4 sm:p-5 space-y-3">
              <div className="space-y-1">
                <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Platform Name</label>
                <input
                  name="name"
                  value={platformFormData.name || ''}
                  onChange={(e) => setPlatformFormData(prev => ({ ...prev, name: e.target.value }))}
                  required
                  placeholder="e.g. Instagram"
                  className="w-full h-7 bg-muted/50 border border-white/5 rounded-md px-2.5 text-[10px] font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Icon (Emoji)</label>
                  <input
                    name="icon"
                    value={platformFormData.icon || ''}
                    onChange={(e) => setPlatformFormData(prev => ({ ...prev, icon: e.target.value }))}
                    placeholder="e.g. 📸"
                    className="w-full h-7 bg-muted/50 border border-white/5 rounded-md px-2.5 text-sm focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Sort Order</label>
                  <input
                    name="sort_order"
                    type="number"
                    value={platformFormData.sort_order || 0}
                    onChange={(e) => setPlatformFormData(prev => ({ ...prev, sort_order: parseInt(e.target.value) || 0 }))}
                    className="w-full h-7 bg-muted/50 border border-white/5 rounded-md px-2.5 text-[10px] font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Default Markup %</label>
                <div className="relative">
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-[9px]">%</span>
                  <input
                    name="markup_pct"
                    type="number"
                    step="0.01"
                    value={platformFormData.markup_pct ?? 0}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : parseFloat(e.target.value);
                      setPlatformFormData(prev => ({ ...prev, markup_pct: val as any }));
                    }}
                    required
                    className="w-full h-7 bg-muted/50 border border-white/5 rounded-md px-2.5 text-[10px] font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                  />
                </div>
              </div>
              <div className="pt-2 flex gap-2">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setIsPlatformModalOpen(false)} 
                  className="flex-1 h-7 rounded-md font-black uppercase tracking-widest text-[8px]"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading} 
                  className="flex-1 h-7 px-4 rounded-md font-black uppercase tracking-widest text-[8px] shadow-lg shadow-blue-600/10"
                >
                  {loading ? 'Saving...' : 'Save'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-background w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-[360px] sm:rounded-lg shadow-2xl flex flex-col overflow-hidden border-none sm:border border-white/10 animate-in slide-in-from-bottom-4 duration-300">
            <div className="flex justify-between items-center p-3 sm:p-4 border-b border-white/5 bg-muted/30">
              <div>
                <h2 className="text-sm font-black uppercase tracking-tight">{currentCategory ? 'Edit Category' : 'New Category'}</h2>
                <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">Group your services</p>
              </div>
              <button 
                onClick={() => setIsCategoryModalOpen(false)} 
                className="p-1 hover:bg-white/10 rounded-full transition-all active:scale-90"
              >
                <X size={14} />
              </button>
            </div>
            <form onSubmit={handleCategorySubmit} className="p-4 sm:p-5 space-y-3">
              <div className="space-y-1">
                <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Platform</label>
                <select
                  name="platform_id"
                  value={categoryFormData.platform_id || ''}
                  onChange={(e) => setCategoryFormData(prev => ({ ...prev, platform_id: parseInt(e.target.value) }))}
                  required
                  className="w-full h-7 bg-muted/50 border border-white/5 rounded-md px-2.5 text-[10px] font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none appearance-none"
                >
                  <option value="">Select Platform</option>
                  {localPlatforms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Category Name</label>
                <input
                  name="name"
                  value={categoryFormData.name || ''}
                  onChange={(e) => setCategoryFormData(prev => ({ ...prev, name: e.target.value }))}
                  required
                  placeholder="e.g. Real Likes"
                  className="w-full h-7 bg-muted/50 border border-white/5 rounded-md px-2.5 text-[10px] font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Icon (Emoji)</label>
                  <input
                    name="icon"
                    value={categoryFormData.icon || ''}
                    onChange={(e) => setCategoryFormData(prev => ({ ...prev, icon: e.target.value }))}
                    placeholder="e.g. 📸"
                    className="w-full h-7 bg-muted/50 border border-white/5 rounded-md px-2.5 text-sm focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Sort Order</label>
                  <input
                    name="sort_order"
                    type="number"
                    value={categoryFormData.sort_order || 0}
                    onChange={(e) => setCategoryFormData(prev => ({ ...prev, sort_order: parseInt(e.target.value) || 0 }))}
                    className="w-full h-7 bg-muted/50 border border-white/5 rounded-md px-2.5 text-[10px] font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Default Markup %</label>
                  <div className="relative">
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-[9px]">%</span>
                    <input
                      name="markup_pct"
                      type="number"
                      step="0.01"
                      value={categoryFormData.markup_pct ?? 0}
                      onChange={(e) => {
                        const val = e.target.value === '' ? '' : parseFloat(e.target.value);
                        setCategoryFormData(prev => ({ ...prev, markup_pct: val as any }));
                      }}
                      required
                      className="w-full h-7 bg-muted/50 border border-white/5 rounded-md px-2.5 text-[10px] font-mono focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Default Sort</label>
                  <select
                    name="default_sort"
                    value={categoryFormData.default_sort || 'default'}
                    onChange={(e) => setCategoryFormData(prev => ({ ...prev, default_sort: e.target.value }))}
                    required
                    className="w-full h-7 bg-muted/50 border border-white/5 rounded-md px-2.5 text-[10px] font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none appearance-none"
                  >
                    <option value="default">Default</option>
                    <option value="id">ID</option>
                    <option value="price_asc">Price Asc</option>
                    <option value="price_desc">Price Desc</option>
                    <option value="popularity">Popularity</option>
                  </select>
                </div>
              </div>
              <div className="pt-2 flex gap-2">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setIsCategoryModalOpen(false)} 
                  className="flex-1 h-7 rounded-md font-black uppercase tracking-widest text-[8px]"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading} 
                  className="flex-1 h-7 px-4 rounded-md font-black uppercase tracking-widest text-[8px] shadow-lg shadow-blue-600/10"
                >
                  {loading ? 'Saving...' : 'Save'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminPageShell>
  );
}
