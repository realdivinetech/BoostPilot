'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Badge } from "@/components/ui/badge";
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { ClientPortal } from '@/components/ui/client-portal';
import { useModalDismiss } from '@/lib/shared/use-modal-dismiss';
import { createProvider, updateProvider, deleteProvider } from '@/features/providers/actions';
import { importServices } from '@/features/services/actions';
import { Pencil, Trash2, Plus, X, RefreshCw, Globe, Key, Activity, Coins, Search, Check, Info, Download, ChevronDown } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/api/client';
import { cn } from '@/lib/shared/utils';
import { Provider, ProvidersClientProps } from '@/lib/shared/types';
import { NormalizedService } from '@/lib/providers/adapters';

export default function ProvidersClient({ initialProviders, platforms, role: _role }: ProvidersClientProps) {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBrowserOpen, setIsBrowserOpen] = useState(false);
  const [browserServices, setBrowserServices] = useState<NormalizedService[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<Set<string>>(new Set());
  const [browserLoading, setBrowserLoading] = useState(false);
  const [browserSearch, setBrowserSearch] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importWithCategories, setImportWithCategories] = useState(true);
  const [selectedPlatformId, setSelectedPlatformId] = useState<number | 'auto'>('auto');
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0 });
  
  const [currentProvider, setCurrentProvider] = useState<Provider | null>(null);
  const [formData, setFormData] = useState<Partial<Provider>>({});
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const modalRef = useModalDismiss<HTMLDivElement>(isModalOpen, () => setIsModalOpen(false));
  const browserRef = useModalDismiss<HTMLDivElement>(isBrowserOpen, () => setIsBrowserOpen(false));

  const setBtnLoading = (id: string, isLoading: boolean) => {
    setActionLoading(prev => ({ ...prev, [id]: isLoading }));
  };

  const handleOpenBrowser = async (provider: Provider) => {
    const btnId = `browser-${provider.id}`;
    setCurrentProvider(provider);
    setIsBrowserOpen(true);
    setBrowserLoading(true);
    setBtnLoading(btnId, true);
    try {
      const data = await apiGet(`/api/providers/${provider.id}/services`);
      setBrowserServices(data.services || []);
      setSelectedServiceIds(new Set());
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to fetch services', 'error');
      setIsBrowserOpen(false);
    } finally {
      setBrowserLoading(false);
      setBtnLoading(btnId, false);
    }
  };

  const handleImportSelected = async () => {
    if (!currentProvider || selectedServiceIds.size === 0) return;
    
    setIsImporting(true);
    setImportProgress({ current: 0, total: selectedServiceIds.size });
    
    try {
      const serviceIds = Array.from(selectedServiceIds);
      
      const res = await importServices(
        currentProvider.id, 
        serviceIds, 
        importWithCategories, 
        selectedPlatformId === 'auto' ? undefined : selectedPlatformId
      );
      
      if (res.success) {
        (window as any)?.bpToast?.show?.(res.message || 'Import completed successfully', 'success');
      } else {
        (window as any)?.bpToast?.show?.(res.error || 'Failed to import services', 'error');
      }
      
      setIsBrowserOpen(false);
      router.refresh();
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to start import', 'error');
    } finally {
      setIsImporting(false);
      setImportProgress({ current: 0, total: 0 });
    }
  };

  const toggleServiceSelection = (id: string) => {
    const next = new Set(selectedServiceIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedServiceIds(next);
  };

  const filteredBrowserServices = browserServices.filter(s => 
    s.name.toLowerCase().includes(browserSearch.toLowerCase()) || 
    s.category.toLowerCase().includes(browserSearch.toLowerCase()) ||
    String(s.provider_service_id).includes(browserSearch)
  );

  const handleOpenAdd = () => {
    setCurrentProvider(null);
    setFormData({
      name: '',
      api_url: '',
      api_key: '',
      status: 'active',
      is_intentionally_down: false,
      latency_ms: 0,
      error_rate: 0,
      markup_pct: 0
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (provider: Provider) => {
    setCurrentProvider(provider);
    setFormData({ ...provider });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      setTimeout(() => setConfirmDeleteId(prev => prev === id ? null : prev), 3000);
      return;
    }

    const btnId = `delete-${id}`;
    setBtnLoading(btnId, true);
    setConfirmDeleteId(null);
    try {
      const res = await deleteProvider(id);
      if (res && !res.success && (res as any).requiresForce) {
        const svcCount = (res as any).serviceCount ?? 0;
        const ok = confirm(
          `This provider has ${svcCount} service${svcCount === 1 ? '' : 's'} that will be permanently deleted as well. Delete anyway?`
        );
        if (ok) {
          await deleteProvider(id, true);
        } else {
          return;
        }
      }
      (window as any)?.bpToast?.show?.('Provider deleted successfully', 'success');
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to delete provider', 'error');
      console.error(e);
    } finally {
      setBtnLoading(btnId, false);
    }
  };

  const handleSync = async (id: number) => {
    const btnId = `sync-${id}`;
    setBtnLoading(btnId, true);
    try {
      const data = await apiPost(`/api/providers/${id}/services/sync`);
      (window as any)?.bpToast?.show?.(`Synced: +${data.inserted || 0} • ~${data.updated || 0}`, 'success');
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to sync services', 'error');
    } finally {
      setBtnLoading(btnId, false);
    }
  };

  const handleSyncAll = async () => {
    setBtnLoading('sync-all', true);
    try {
      const data = await apiPost(`/api/providers/sync-all`);
      (window as any)?.bpToast?.show?.(`Synced ${data.providers} providers: +${data.inserted || 0} • ~${data.updated || 0}`, 'success');
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to sync all providers', 'error');
    } finally {
      setBtnLoading('sync-all', false);
    }
  };

  const handleFetchBalance = async (id: number) => {
    const btnId = `balance-${id}`;
    setBtnLoading(btnId, true);
    try {
      const data = await apiPost(`/api/providers/${id}/balance`, undefined);
      (window as any)?.bpToast?.show?.(`Balance updated: ${data.balance} ${data.currency}`, 'success');
      router.refresh();
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to fetch balance', 'error');
    } finally {
      setBtnLoading(btnId, false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (currentProvider) {
        await updateProvider(currentProvider.id, formData);
        (window as any)?.bpToast?.show?.('Provider updated successfully', 'success');
      } else {
        await createProvider(formData);
        (window as any)?.bpToast?.show?.('Provider created successfully', 'success');
      }
      setIsModalOpen(false);
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to save provider', 'error');
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    let val: any = value;
    if (type === 'checkbox') {
      val = (e.target as HTMLInputElement).checked;
    } else if (type === 'number') {
      if (value === '') {
        val = '';
      } else {
        val = parseFloat(value);
      }
    }
    setFormData(prev => ({ ...prev, [name]: val }));
  };

  return (
    <AdminPageShell
      title="Providers"
      subtitle="Manage external SMM API providers and sync services."
      showStats={false}
      actions={
        <div className="flex items-center gap-2">
          <button 
            onClick={handleSyncAll}
            disabled={actionLoading['sync-all']}
            className="hidden sm:flex items-center gap-2 h-11 px-5 rounded-xl bg-muted/50 border border-border text-[13px] font-black uppercase tracking-widest text-muted-foreground hover:bg-muted hover:text-foreground transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`h-4 w-4 ${actionLoading['sync-all'] ? 'animate-spin' : ''}`} />
            {actionLoading['sync-all'] ? 'Syncing...' : 'Sync All'}
          </button>
          <button 
            onClick={handleOpenAdd}
            className="flex items-center gap-2 h-11 px-6 rounded-xl bg-primary text-[13px] font-black uppercase tracking-widest text-primary-foreground hover:opacity-90 shadow-lg shadow-primary/20 transition-all active:scale-[0.98]"
          >
            <Plus className="h-4.5 w-4.5" />
            Add Provider
          </button>
        </div>
      }
    >
      <div className="bg-card border rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-muted/50 border-b h-14">
                <th className="px-6 text-left text-[13px] font-black uppercase tracking-[0.2em] text-muted-foreground w-20">ID</th>
                <th className="px-6 text-left text-[13px] font-black uppercase tracking-[0.2em] text-muted-foreground">Provider Info</th>
                <th className="px-6 text-left text-[13px] font-black uppercase tracking-[0.2em] text-muted-foreground hidden lg:table-cell">API URL</th>
                <th className="px-6 text-left text-[13px] font-black uppercase tracking-[0.2em] text-muted-foreground hidden md:table-cell">Status</th>
                <th className="px-6 text-right text-[13px] font-black uppercase tracking-[0.2em] text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y border-border">
              {initialProviders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center">
                    <p className="text-[13px] font-black uppercase tracking-widest text-muted-foreground">No providers yet</p>
                    <p className="text-sm text-muted-foreground/60 mt-2">Connect a provider to start browsing and importing services.</p>
                  </td>
                </tr>
              ) : initialProviders.map((prov) => (
                <tr key={prov.id} className="group hover:bg-muted/30 transition-colors">
                  <td className="px-6 py-6 whitespace-nowrap">
                    <span className="text-[14px] font-mono font-bold text-muted-foreground/50">#{prov.id}</span>
                  </td>
                  <td className="px-6 py-6">
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-3">
                        <span className="text-[16px] font-bold text-foreground group-hover:text-primary transition-colors">{prov.name}</span>
                        <div className={`md:hidden inline-flex items-center h-2 w-2 rounded-full ${
                          prov.status === 'active' ? 'bg-emerald-500' : prov.status === 'degraded' ? 'bg-amber-500' : 'bg-red-500'
                        }`} />
                      </div>
                      
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <span className="text-[11px] font-black text-muted-foreground uppercase tracking-widest bg-muted px-2 py-0.5 rounded border border-border">
                          {prov.markup_pct}% Base Markup
                        </span>
                        
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-mono font-black text-primary">
                            {prov.balance !== undefined ? prov.balance.toFixed(2) : '0.00'} {prov.balance_currency || 'USD'}
                          </span>
                          <button 
                            onClick={() => handleFetchBalance(prov.id)} 
                            disabled={actionLoading[`balance-${prov.id}`]}
                            aria-label={`Refresh balance for ${prov.name}`}
                            className="p-1 hover:bg-amber-500/10 rounded text-muted-foreground/40 hover:text-amber-500 transition-all disabled:opacity-50"
                            title="Refresh Balance"
                          >
                            <RefreshCw className={`h-3 w-3 ${actionLoading[`balance-${prov.id}`] ? 'animate-spin' : ''}`} />
                          </button>
                        </div>
                      </div>

                      {/* Mobile API URL */}
                      <div className="lg:hidden flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground/40 max-w-[200px] truncate">
                        <Globe className="h-3.5 w-3.5 shrink-0" />
                        {prov.api_url}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-6 whitespace-nowrap hidden lg:table-cell">
                    <div className="flex items-center gap-2 text-[14px] font-medium text-muted-foreground/60 max-w-[200px] truncate">
                      <Globe className="h-4 w-4 shrink-0" />
                      {prov.api_url}
                    </div>
                  </td>
                  <td className="px-6 py-6 whitespace-nowrap hidden md:table-cell">
                    <div className={cn(
                      "inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-[11px] font-black uppercase tracking-widest border transition-all duration-500",
                      prov.status === 'active' 
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' 
                        : prov.status === 'degraded'
                        ? 'bg-amber-500/10 border-amber-500/20 text-amber-500'
                        : 'bg-red-500/10 border-red-500/20 text-red-500'
                    )}>
                      <div className={cn(
                        "h-2 w-2 rounded-full",
                        prov.status === 'active' ? 'bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 
                        prov.status === 'degraded' ? 'bg-amber-500 animate-pulse' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]'
                      )} />
                      {prov.status}
                      {prov.status === 'down' && prov.is_intentionally_down && (
                        <span className="ml-2 text-[8px] font-black bg-amber-500/20 text-amber-600 px-1.5 py-0.5 rounded border border-amber-500/30">MUTED</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-6 whitespace-nowrap text-right">
                    <div className="flex justify-end items-center gap-1">
                      <button 
                        onClick={() => handleOpenBrowser(prov)} 
                        disabled={actionLoading[`browser-${prov.id}`]}
                        className="p-2.5 hover:bg-primary/10 rounded-xl text-muted-foreground/60 hover:text-primary transition-all disabled:opacity-50"
                        aria-label={`Browse services for ${prov.name}`}
                        title="Browse Services"
                      >
                        <Search className={`h-5 w-5 ${actionLoading[`browser-${prov.id}`] ? 'animate-pulse' : ''}`} />
                      </button>
                      <button 
                        onClick={() => handleSync(prov.id)} 
                        disabled={actionLoading[`sync-${prov.id}`]}
                        className="p-2.5 hover:bg-emerald-500/10 rounded-xl text-muted-foreground/60 hover:text-emerald-500 transition-all disabled:opacity-50"
                        aria-label={`Sync services for ${prov.name}`}
                        title="Sync Services"
                      >
                        <RefreshCw className={`h-5 w-5 ${actionLoading[`sync-${prov.id}`] ? 'animate-spin' : ''}`} />
                      </button>
                      <button 
                        onClick={() => handleOpenEdit(prov)} 
                        className="p-2.5 hover:bg-accent rounded-xl text-muted-foreground/60 hover:text-foreground transition-all"
                        aria-label={`Edit ${prov.name}`}
                        title="Edit Provider"
                      >
                        <Pencil className="h-5 w-5" />
                      </button>
                      <button 
                        onClick={() => handleDelete(prov.id)} 
                        disabled={actionLoading[`delete-${prov.id}`]}
                        className={cn(
                          "p-2.5 rounded-xl transition-all disabled:opacity-50 flex items-center gap-2",
                          confirmDeleteId === prov.id 
                            ? "bg-amber-500/10 text-amber-600 dark:text-amber-500 px-4" 
                            : "hover:bg-destructive/10 text-muted-foreground/60 hover:text-destructive"
                        )}
                        aria-label={confirmDeleteId === prov.id ? `Confirm delete ${prov.name}` : `Delete ${prov.name}`}
                        title={confirmDeleteId === prov.id ? "Click again to confirm" : "Delete Provider"}
                      >
                        <Trash2 className={`h-5 w-5 ${actionLoading[`delete-${prov.id}`] ? 'animate-spin' : ''}`} />
                        {confirmDeleteId === prov.id && (
                          <span className="text-[10px] font-black uppercase tracking-widest">Confirm?</span>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <ClientPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-md animate-in fade-in duration-300"
            onMouseDown={(e) => { if (e.target === e.currentTarget) setIsModalOpen(false); }}
          >
            <div ref={modalRef} className="bg-background w-full h-full sm:h-auto sm:max-h-[95vh] sm:max-w-xl sm:rounded-[2rem] shadow-2xl flex flex-col overflow-hidden border-none sm:border border-border animate-in slide-in-from-bottom-12 duration-500">
              <div className="flex justify-between items-center p-6 sm:p-8 border-b border-border bg-muted/20 shrink-0">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <Activity className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-foreground">
                        {currentProvider ? 'Edit Provider' : 'New Provider'}
                      </h2>
                      <p className="text-[12px] sm:text-[13px] font-bold text-muted-foreground uppercase tracking-widest">
                        {currentProvider ? 'Update API connection' : 'Connect new provider'}
                      </p>
                    </div>
                  </div>
                </div>
                <button 
                  onClick={() => setIsModalOpen(false)} 
                  aria-label="Close dialog"
                  className="p-2.5 bg-muted/50 hover:bg-muted rounded-xl transition-all active:scale-90 border border-border"
                >
                  <X size={20} className="text-muted-foreground" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 custom-scrollbar">
                <div className="space-y-6">
                  <div className="space-y-2.5">
                    <label htmlFor="provider-name" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Provider Name</label>
                    <div className="relative group">
                      <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-primary pointer-events-none">
                        <Globe className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <input
                        id="provider-name"
                        name="name"
                        value={formData.name || ''}
                        onChange={handleChange}
                        required
                        placeholder="e.g. SMM Main"
                        className="w-full h-12 bg-muted/30 border border-border rounded-xl pl-11 pr-4 text-[14px] font-medium text-foreground placeholder:text-muted-foreground/20 focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <label htmlFor="provider-markup" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Default Markup</label>
                    <div className="relative group">
                      <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-primary pointer-events-none">
                        <Coins className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <input
                        id="provider-markup"
                        name="markup_pct"
                        type="number"
                        step="0.01"
                        value={formData.markup_pct ?? ''}
                        onChange={handleChange}
                        required
                        placeholder="0.00"
                        className="w-full h-12 bg-muted/30 border border-border rounded-xl pl-11 pr-12 text-[14px] font-mono font-bold text-primary focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none"
                      />
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-black text-[13px]">%</div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <label htmlFor="provider-api-url" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1 flex items-center justify-between">
                      <span>API Endpoint</span>
                      <span className="text-[9px] font-bold text-primary/40 lowercase tracking-normal">e.g. /api/v2</span>
                    </label>
                    <div className="relative group">
                      <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-primary pointer-events-none">
                        <Activity className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <input
                        id="provider-api-url"
                        name="api_url"
                        value={formData.api_url || ''}
                        onChange={handleChange}
                        required
                        placeholder="https://provider.com/api/v2"
                        className="w-full h-12 bg-muted/30 border border-border rounded-xl pl-11 pr-4 text-[14px] font-medium text-foreground placeholder:text-muted-foreground/20 focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <label htmlFor="provider-api-key" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">API Key</label>
                    <div className="relative group">
                      <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-primary pointer-events-none">
                        <Key className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <input
                        id="provider-api-key"
                        name="api_key"
                        value={formData.api_key || ''}
                        onChange={handleChange}
                        type="password"
                        placeholder="••••••••••••••••"
                        className="w-full h-12 bg-muted/30 border border-border rounded-xl pl-11 pr-4 text-[14px] font-medium text-foreground placeholder:text-muted-foreground/20 focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <label htmlFor="provider-status" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Status</label>
                    <div className="relative group">
                      <div className="absolute left-4 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-primary pointer-events-none">
                        <Activity className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <select
                        id="provider-status"
                        name="status"
                        value={formData.status || 'active'}
                        onChange={handleChange}
                        className="w-full h-12 bg-muted/30 border border-border rounded-xl pl-11 pr-12 text-[14px] font-medium text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none appearance-none cursor-pointer"
                      >
                        <option value="active">Active</option>
                        <option value="degraded">Degraded</option>
                        <option value="down">Down</option>
                      </select>
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                        <ChevronDown className="h-4 w-4" />
                      </div>
                    </div>
                  </div>

                  {formData.status === 'down' && (
                    <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 animate-in fade-in slide-in-from-top-2 duration-300">
                      <div className="mt-0.5">
                        <input
                          type="checkbox"
                          id="is_intentionally_down"
                          name="is_intentionally_down"
                          checked={formData.is_intentionally_down || false}
                          onChange={handleChange}
                          className="w-5 h-5 rounded-lg border-amber-500/50 text-amber-600 focus:ring-amber-500/20 transition-all cursor-pointer"
                        />
                      </div>
                      <label htmlFor="is_intentionally_down" className="flex flex-col cursor-pointer">
                        <span className="text-[13px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400">Intentionally Down</span>
                        <span className="text-[11px] font-bold text-amber-600/60 dark:text-amber-400/60 leading-tight">Mute admin alerts for this status</span>
                      </label>
                    </div>
                  )}
                </div>

                <div className="pt-4 flex gap-4">
                  <button 
                    type="button" 
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 h-12 px-6 rounded-xl font-black uppercase tracking-widest text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground transition-all active:scale-95 border border-transparent hover:border-border"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    disabled={loading}
                    className="flex-[2] h-12 bg-primary hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl font-black uppercase tracking-widest text-[11px] text-primary-foreground shadow-lg shadow-primary/20 transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : currentProvider ? 'Update Provider' : 'Create Provider'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ClientPortal>
      )}

      {isBrowserOpen && (
        <ClientPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-md animate-in fade-in duration-300"
            onMouseDown={(e) => { if (e.target === e.currentTarget) setIsBrowserOpen(false); }}
          >
            <div ref={browserRef} className="bg-background w-full h-full sm:h-[85vh] sm:max-w-6xl sm:rounded-[2rem] shadow-2xl flex flex-col overflow-hidden border-none sm:border border-border animate-in slide-in-from-bottom-12 duration-500">
              {/* Header */}
              <div className="p-6 sm:p-8 border-b border-border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 bg-muted/20 shrink-0">
                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-foreground flex items-center gap-3">
                    <Search className="h-6 w-6 text-primary" />
                    Service Browser
                  </h2>
                  <div className="flex flex-wrap items-center gap-3">
                    <Badge variant="outline" className="text-[11px] font-black text-primary uppercase tracking-widest bg-primary/10 px-3 py-1 rounded-lg border-primary/20">
                      {currentProvider?.name}
                    </Badge>
                    <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">
                      {browserServices.length} Services Available
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div className="relative group flex-1 sm:flex-initial">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground transition-colors group-focus-within:text-primary" />
                    <input 
                      type="text"
                      placeholder="Search name or ID..."
                      aria-label="Search services"
                      className="h-12 w-full sm:w-80 bg-background border border-border rounded-xl pl-12 pr-4 text-[15px] font-medium text-foreground placeholder:text-muted-foreground/30 focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none"
                      value={browserSearch}
                      onChange={(e) => setBrowserSearch(e.target.value)}
                    />
                  </div>
                  <button 
                    onClick={() => setIsBrowserOpen(false)} 
                    aria-label="Close dialog"
                    className="p-3 bg-muted/50 hover:bg-muted rounded-xl transition-all group shrink-0 border border-border"
                  >
                    <X size={20} className="text-muted-foreground group-hover:text-foreground transition-colors" />
                  </button>
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-auto bg-muted/5 custom-scrollbar">
                {browserLoading ? (
                  <div className="h-full flex flex-col items-center justify-center gap-6 text-muted-foreground animate-in fade-in duration-500">
                    <div className="relative">
                      <RefreshCw className="h-12 w-12 animate-spin text-primary" />
                    </div>
                    <div className="flex flex-col items-center gap-2">
                      <span className="text-sm sm:text-lg font-black uppercase tracking-[0.2em] text-foreground">Syncing Catalog</span>
                      <span className="text-[11px] sm:text-[13px] font-bold uppercase tracking-widest text-muted-foreground">Retrieving services from {currentProvider?.name}</span>
                    </div>
                  </div>
                ) : filteredBrowserServices.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center gap-6 text-muted-foreground">
                    <div className="p-6 bg-muted rounded-2xl border border-border">
                      <Search className="h-12 w-12 text-muted-foreground/20" />
                    </div>
                    <p className="text-sm sm:text-lg font-black uppercase tracking-widest opacity-40">No services match your search</p>
                  </div>
                ) : (
                  <div className="min-w-full inline-block align-middle">
                    <div className="overflow-hidden">
                      <table className="min-w-full divide-y border-border">
                        <thead className="bg-muted/50 sticky top-0 z-10 backdrop-blur-md">
                          <tr>
                            <th className="px-6 py-4 text-left w-14">
                              <input 
                                type="checkbox" 
                                aria-label="Select all services"
                                className="w-5 h-5 rounded-lg border-border bg-background text-primary focus:ring-primary/20 transition-all cursor-pointer"
                                checked={selectedServiceIds.size === filteredBrowserServices.length && filteredBrowserServices.length > 0}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedServiceIds(new Set(filteredBrowserServices.map(s => s.provider_service_id)));
                                  } else {
                                    setSelectedServiceIds(new Set());
                                  }
                                }}
                              />
                            </th>
                            <th className="px-6 py-4 text-left text-[11px] font-black uppercase tracking-widest text-muted-foreground/60">ID / Service Name</th>
                            <th className="px-6 py-4 text-left text-[11px] font-black uppercase tracking-widest text-muted-foreground/60 hidden md:table-cell">Category</th>
                            <th className="px-6 py-4 text-right text-[11px] font-black uppercase tracking-widest text-muted-foreground/60">Rate</th>
                            <th className="px-6 py-4 text-right text-[11px] font-black uppercase tracking-widest text-muted-foreground/60 hidden lg:table-cell">Limits</th>
                            <th className="px-6 py-4 text-right text-[11px] font-black uppercase tracking-widest text-muted-foreground/60">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y border-border bg-background/50">
                          {filteredBrowserServices.map((s) => (
                            <tr 
                              key={s.provider_service_id} 
                              className={cn(
                                "group cursor-pointer hover:bg-primary/5 transition-all duration-300",
                                selectedServiceIds.has(s.provider_service_id) ? 'bg-primary/[0.03]' : ''
                              )}
                              onClick={() => toggleServiceSelection(s.provider_service_id)}
                            >
                              <td className="px-6 py-5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                <input 
                                  type="checkbox" 
                                  aria-label={`Select ${s.name}`}
                                  className="w-5 h-5 rounded-lg border-border bg-background text-primary focus:ring-primary/20 transition-all cursor-pointer"
                                  checked={selectedServiceIds.has(s.provider_service_id)}
                                  onChange={() => toggleServiceSelection(s.provider_service_id)}
                                />
                              </td>
                              <td className="px-6 py-5">
                                <div className="flex flex-col gap-1">
                                  <span className="text-[11px] font-mono font-bold text-muted-foreground/40 uppercase">ID: {s.provider_service_id}</span>
                                  <span className="text-[15px] font-black text-foreground leading-tight group-hover:text-primary transition-colors">{s.name}</span>
                                  {s.description && (
                                    <div className="flex items-center gap-2 mt-1 opacity-40 group-hover:opacity-100 transition-opacity">
                                      <Info className="h-3.5 w-3.5 text-muted-foreground" />
                                      <span className="text-[11px] text-muted-foreground truncate max-w-[400px]">{s.description}</span>
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="px-6 py-5 whitespace-nowrap hidden md:table-cell">
                                <Badge variant="secondary" className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-lg bg-muted border border-border text-muted-foreground/60">
                                  {s.category}
                                </Badge>
                              </td>
                              <td className="px-6 py-5 text-right whitespace-nowrap">
                                <div className="flex flex-col items-end">
                                  <span className="text-[16px] font-mono font-black text-emerald-500">${s.rate_per_1000_base.toFixed(4)}</span>
                                  <span className="text-[10px] font-bold text-muted-foreground/30 uppercase tracking-widest">Per 1k</span>
                                </div>
                              </td>
                              <td className="px-6 py-5 text-right whitespace-nowrap hidden lg:table-cell">
                                <div className="flex flex-col items-end">
                                  <span className="text-[14px] font-black text-foreground">{s.min_qty.toLocaleString()} - {s.max_qty.toLocaleString()}</span>
                                  <span className="text-[10px] font-bold text-muted-foreground/30 uppercase tracking-widest">Quantity</span>
                                </div>
                              </td>
                              <td className="px-6 py-5 text-right whitespace-nowrap">
                                <div className="flex justify-end">
                                  {selectedServiceIds.has(s.provider_service_id) ? (
                                    <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center animate-in zoom-in duration-300 shadow-lg shadow-primary/20">
                                      <Check className="h-4 w-4 text-primary-foreground" />
                                    </div>
                                  ) : (
                                    <div className="h-8 w-8 rounded-full border border-border group-hover:border-primary/40 transition-all" />
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-6 sm:p-8 border-t border-border bg-muted/20 flex flex-col sm:flex-row justify-between items-center gap-6">
                <div className="flex flex-col sm:flex-row items-center gap-6 w-full sm:w-auto">
                  <div className="flex items-center gap-4 w-full sm:w-auto">
                    <div className={cn(
                      "h-12 px-5 rounded-2xl flex items-center gap-3 border transition-all flex-1 sm:flex-initial",
                      selectedServiceIds.size > 0 
                        ? "bg-primary/10 border-primary/20 text-primary" 
                        : "bg-muted border-border text-muted-foreground/40"
                    )}>
                      <Download className="h-5 w-5" />
                      <span className="text-[13px] font-black uppercase tracking-widest">
                        {selectedServiceIds.size} Selected
                      </span>
                    </div>
                    {selectedServiceIds.size > 0 && (
                      <button 
                        onClick={() => setSelectedServiceIds(new Set())}
                        className="text-[11px] font-black uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {/* Platform Selector */}
                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <span className="hidden lg:inline text-[11px] font-black uppercase tracking-widest text-muted-foreground/40 whitespace-nowrap">Platform:</span>
                    <div className="relative flex-1 sm:flex-initial">
                      <select
                        value={selectedPlatformId}
                        aria-label="Import platform"
                        onChange={(e) => setSelectedPlatformId(e.target.value === 'auto' ? 'auto' : Number(e.target.value))}
                        className="h-12 w-full sm:w-48 bg-background border border-border rounded-xl px-4 text-[12px] font-black uppercase tracking-widest focus:ring-2 focus:ring-primary/20 focus:border-primary/40 outline-none appearance-none cursor-pointer"
                      >
                        <option value="auto">✨ Auto Detect</option>
                        {platforms.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                        <ChevronDown className="h-4 w-4" />
                      </div>
                    </div>
                  </div>

                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className={cn(
                      "w-12 h-6 rounded-full p-1 transition-all duration-300",
                      importWithCategories ? 'bg-primary' : 'bg-muted border border-border'
                    )}>
                      <div className={cn(
                        "w-4 h-4 bg-white rounded-full transition-transform duration-300 shadow-sm",
                        importWithCategories ? 'translate-x-6' : 'translate-x-0'
                      )} />
                    </div>
                    <input 
                      type="checkbox" 
                      className="hidden" 
                      checked={importWithCategories}
                      onChange={(e) => setImportWithCategories(e.target.checked)}
                    />
                    <div className="flex flex-col">
                      <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground/60 group-hover:text-foreground transition-colors">Import Categories</span>
                      <span className="text-[9px] font-bold text-muted-foreground/30 uppercase">Create missing groups</span>
                    </div>
                  </label>
                </div>

                <div className="flex items-center gap-4 w-full sm:w-auto">
                  <button 
                    onClick={() => setIsBrowserOpen(false)}
                    className="flex-1 sm:flex-initial h-12 px-8 rounded-2xl font-black uppercase tracking-widest text-[12px] text-muted-foreground hover:bg-muted hover:text-foreground transition-all border border-transparent hover:border-border"
                  >
                    Close
                  </button>
                  <button 
                    onClick={handleImportSelected}
                    disabled={isImporting || selectedServiceIds.size === 0}
                    className="flex-[2] sm:flex-initial h-12 px-10 bg-primary hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed rounded-2xl font-black uppercase tracking-widest text-[12px] text-primary-foreground shadow-lg shadow-primary/20 transition-all active:scale-[0.98] flex items-center justify-center gap-3"
                  >
                    {isImporting ? (
                      <RefreshCw className="h-5 w-5 animate-spin" />
                    ) : (
                      <Plus className="h-5 w-5" />
                    )}
                    {isImporting ? `Importing ${importProgress.current}/${importProgress.total}...` : 'Import Services'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ClientPortal>
      )}
    </AdminPageShell>
  );
}
