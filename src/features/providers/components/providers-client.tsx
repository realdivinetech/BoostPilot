'use client';

import { useState } from 'react';
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { Button } from '@/components/ui/button';
import { createProvider, updateProvider, deleteProvider } from '@/features/providers/actions';
import { Pencil, Trash2, Plus, X, RefreshCw, Globe, Key, Activity, Coins, Search, Check, Info, Download } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/api/client';
import { Provider, ProvidersClientProps } from '@/lib/shared/types';
import { NormalizedService } from '@/lib/providers/adapters';

export default function ProvidersClient({ initialProviders, role }: ProvidersClientProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBrowserOpen, setIsBrowserOpen] = useState(false);
  const [browserServices, setBrowserServices] = useState<NormalizedService[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<Set<string>>(new Set());
  const [browserLoading, setBrowserLoading] = useState(false);
  const [browserSearch, setBrowserSearch] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0 });
  
  const [currentProvider, setCurrentProvider] = useState<Provider | null>(null);
  const [formData, setFormData] = useState<Partial<Provider>>({});
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});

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
      const servicesToImport = browserServices.filter(s => selectedServiceIds.has(s.provider_service_id));
      
      let inserted = 0;
      let updated = 0;
      let current = 0;
      
      for (const s of servicesToImport) {
        try {
          const res = await apiPost(`/api/providers/${currentProvider.id}/services/sync-single`, s);
          if (res.status === 'inserted') inserted++;
          else if (res.status === 'updated') updated++;
        } catch (err) {
          console.error(`Failed to import service ${s.provider_service_id}:`, err);
        }
        current++;
        setImportProgress({ current, total: servicesToImport.length });
      }
      
      (window as any)?.bpToast?.show?.(`Imported: +${inserted} • ~${updated}`, 'success');
      setIsBrowserOpen(false);
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to import services', 'error');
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
    s.provider_service_id.includes(browserSearch)
  );

  const handleOpenAdd = () => {
    setCurrentProvider(null);
    setFormData({
      name: '',
      api_url: '',
      api_key: '',
      status: 'active',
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
    if (confirm('Are you sure you want to delete this provider?')) {
      const btnId = `delete-${id}`;
      setBtnLoading(btnId, true);
      try {
        await deleteProvider(id);
        (window as any)?.bpToast?.show?.('Provider deleted successfully', 'success');
      } catch (e: any) {
        (window as any)?.bpToast?.show?.(e.message || 'Failed to delete provider', 'error');
        console.error(e);
      } finally {
        setBtnLoading(btnId, false);
      }
    }
  };

  const handleSync = async (id: number) => {
    const btnId = `sync-${id}`;
    setBtnLoading(btnId, true);
    try {
      const data = await apiPost(`/api/providers/${id}/services/sync`);
      (window as any)?.bpToast?.show?.(`Synced: +${data.inserted} • ~${data.updated}`, 'success');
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
      (window as any)?.bpToast?.show?.(`Synced ${data.providers} providers: +${data.inserted} • ~${data.updated}`, 'success');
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
      (window as any)?.bpToast?.show?.(`Balance: ${data.balance} ${data.currency}`, 'success');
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
    if (type === 'number') {
      val = parseFloat(value);
    }
    setFormData(prev => ({ ...prev, [name]: val }));
  };

  return (
    <AdminPageShell
      title="Providers"
      subtitle="Manage external SMM API providers and sync services."
      actions={
        <div className="flex items-center gap-2">
          <button 
            onClick={handleSyncAll}
            disabled={actionLoading['sync-all']}
            className="hidden sm:flex items-center gap-2 h-8 px-3 rounded-lg bg-white/5 border border-white/10 text-[11px] font-black uppercase tracking-widest text-muted-foreground hover:bg-white/10 hover:text-white transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`h-3 w-3 ${actionLoading['sync-all'] ? 'animate-spin' : ''}`} />
            {actionLoading['sync-all'] ? 'Syncing...' : 'Sync All'}
          </button>
          <button 
            onClick={handleOpenAdd}
            className="flex items-center gap-2 h-8 px-4 rounded-lg bg-blue-600 text-[11px] font-black uppercase tracking-widest text-white hover:bg-blue-500 shadow-lg shadow-blue-500/20 transition-all active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Provider
          </button>
        </div>
      }
    >
      <div className="bg-background/50 border border-white/5 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-muted/30 border-b border-white/5 h-12">
                <th className="px-4 text-left text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/50">ID</th>
                <th className="px-4 text-left text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/50">Provider Info</th>
                <th className="px-4 text-left text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/50 hidden md:table-cell">API URL</th>
                <th className="px-4 text-left text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/50">Status</th>
                <th className="px-4 text-left text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/50 hidden sm:table-cell text-right">Performance</th>
                <th className="px-4 text-right text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/50">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {initialProviders.map((prov) => (
                <tr key={prov.id} className="group hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-4 whitespace-nowrap">
                    <span className="text-[11px] font-mono font-bold text-muted-foreground/50">#{prov.id}</span>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="text-[13px] font-bold text-white group-hover:text-blue-400 transition-colors">{prov.name}</span>
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">
                        {prov.markup_pct}% Base Markup
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap hidden md:table-cell">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground/60 max-w-[150px] truncate">
                      <Globe className="h-3 w-3 shrink-0" />
                      {prov.api_url}
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                      prov.status === 'active' 
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                        : prov.status === 'degraded'
                        ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                        : 'bg-red-500/10 border-red-500/20 text-red-400'
                    }`}>
                      <div className={`h-1.5 w-1.5 rounded-full ${
                        prov.status === 'active' ? 'bg-emerald-400' : prov.status === 'degraded' ? 'bg-amber-400' : 'bg-red-400'
                      }`} />
                      {prov.status}
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap hidden sm:table-cell text-right">
                    <div className="flex flex-col items-end">
                      <span className="text-[11px] font-mono font-bold text-white">{prov.latency_ms}ms</span>
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">Latency</span>
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-right">
                    <div className="flex justify-end items-center gap-0.5">
                      <button 
                        onClick={() => handleOpenBrowser(prov)} 
                        disabled={actionLoading[`browser-${prov.id}`]}
                        className="p-1.5 hover:bg-blue-500/10 rounded-md text-muted-foreground/60 hover:text-blue-400 transition-all disabled:opacity-50"
                        title="Browse Services"
                      >
                        <Search className={`h-3.5 w-3.5 ${actionLoading[`browser-${prov.id}`] ? 'animate-pulse' : ''}`} />
                      </button>
                      <button 
                        onClick={() => handleSync(prov.id)} 
                        disabled={actionLoading[`sync-${prov.id}`]}
                        className="p-1.5 hover:bg-emerald-500/10 rounded-md text-muted-foreground/60 hover:text-emerald-400 transition-all disabled:opacity-50"
                        title="Sync Services"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${actionLoading[`sync-${prov.id}`] ? 'animate-spin' : ''}`} />
                      </button>
                      <button 
                        onClick={() => handleFetchBalance(prov.id)} 
                        disabled={actionLoading[`balance-${prov.id}`]}
                        className="p-1.5 hover:bg-amber-500/10 rounded-md text-muted-foreground/60 hover:text-amber-400 transition-all disabled:opacity-50"
                        title="Check Balance"
                      >
                        <Coins className={`h-3.5 w-3.5 ${actionLoading[`balance-${prov.id}`] ? 'animate-spin' : ''}`} />
                      </button>
                      <button 
                        onClick={() => handleOpenEdit(prov)} 
                        className="p-1.5 hover:bg-white/10 rounded-md text-muted-foreground/60 hover:text-white transition-all"
                        title="Edit Provider"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button 
                        onClick={() => handleDelete(prov.id)} 
                        disabled={actionLoading[`delete-${prov.id}`]}
                        className="p-1.5 hover:bg-red-500/10 rounded-md text-muted-foreground/60 hover:text-red-500 transition-all disabled:opacity-50"
                        title="Delete Provider"
                      >
                        <Trash2 className={`h-3.5 w-3.5 ${actionLoading[`delete-${prov.id}`] ? 'animate-spin' : ''}`} />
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
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-background rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden border border-white/10 animate-in slide-in-from-bottom-4 duration-300">
            <div className="relative p-5 pb-0">
              <div className="flex justify-between items-start mb-4">
                <div className="space-y-0.5">
                  <h2 className="text-lg font-black uppercase tracking-tight text-white">
                    {currentProvider ? 'Edit Provider' : 'New Provider'}
                  </h2>
                  <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">
                    {currentProvider ? 'Update external API connection' : 'Connect a new SMM provider'}
                  </p>
                </div>
                <button 
                  onClick={() => setIsModalOpen(false)} 
                  className="p-1.5 hover:bg-white/5 rounded-full transition-all group"
                >
                  <X size={18} className="text-muted-foreground group-hover:text-white transition-colors" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-5 pt-0 space-y-4">
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">Provider Name</label>
                  <div className="relative group">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500">
                      <Globe className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <input
                      name="name"
                      value={formData.name || ''}
                      onChange={handleChange}
                      required
                      placeholder="e.g. SMM Main"
                      className="w-full h-10 bg-muted/50 border border-white/5 rounded-lg pl-10 pr-4 text-sm font-bold text-white placeholder:text-muted-foreground/50 focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">Default Markup</label>
                  <div className="relative group">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500">
                      <Coins className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <input
                      name="markup_pct"
                      type="number"
                      step="0.01"
                      value={formData.markup_pct || 0}
                      onChange={handleChange}
                      required
                      placeholder="0.00"
                      className="w-full h-10 bg-muted/50 border border-white/5 rounded-lg pl-10 pr-10 text-sm font-mono text-white focus:ring-1 focus:ring-blue-500/50 transition-all outline-none"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-[11px]">%</div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">API Endpoint</label>
                  <div className="relative group">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500">
                      <Activity className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <input
                      name="api_url"
                      value={formData.api_url || ''}
                      onChange={handleChange}
                      required
                      placeholder="https://provider.com/api/v2"
                      className="w-full h-10 bg-muted/50 border border-white/5 rounded-lg pl-10 pr-4 text-sm font-medium text-white placeholder:text-muted-foreground/50 focus:ring-1 focus:ring-blue-500/50 transition-all outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">API Key</label>
                  <div className="relative group">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500">
                      <Key className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <input
                      name="api_key"
                      value={formData.api_key || ''}
                      onChange={handleChange}
                      type="password"
                      placeholder="••••••••••••••••"
                      className="w-full h-10 bg-muted/50 border border-white/5 rounded-lg pl-10 pr-4 text-sm font-mono text-white placeholder:text-muted-foreground/50 focus:ring-1 focus:ring-blue-500/50 transition-all outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">Status</label>
                  <div className="relative group">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500 pointer-events-none">
                      <Activity className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <select
                      name="status"
                      value={formData.status || 'active'}
                      onChange={handleChange}
                      className="w-full h-10 bg-muted/50 border border-white/5 rounded-lg pl-10 pr-10 text-sm font-bold text-white focus:ring-1 focus:ring-blue-500/50 transition-all outline-none appearance-none"
                    >
                      <option value="active">Active</option>
                      <option value="degraded">Degraded</option>
                      <option value="down">Down</option>
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      <RefreshCw className="h-4 w-4 text-muted-foreground/30" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 h-11 rounded-xl font-black uppercase tracking-widest text-[11px] text-muted-foreground hover:bg-white/5 hover:text-white transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="flex-[2] h-11 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl font-black uppercase tracking-widest text-[11px] text-white shadow-lg shadow-blue-500/20 transition-all active:scale-[0.98]"
                >
                  {loading ? 'Processing...' : currentProvider ? 'Update Provider' : 'Create Provider'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isBrowserOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-background rounded-[32px] shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden border border-white/10 animate-in slide-in-from-bottom-8 duration-300">
            {/* Header */}
            <div className="p-8 pb-6 border-b border-white/5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 bg-muted/20">
              <div className="space-y-1">
                <h2 className="text-2xl font-black uppercase tracking-tight text-white flex items-center gap-3">
                  <Search className="h-6 w-6 text-blue-500" />
                  Service Browser
                </h2>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-blue-400 uppercase tracking-widest bg-blue-500/10 px-2 py-0.5 rounded-full border border-blue-500/20">
                    {currentProvider?.name}
                  </span>
                  <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">
                    {browserServices.length} Services Found
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="relative group flex-1 sm:flex-initial">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-blue-500" />
                  <input 
                    type="text"
                    placeholder="Search name or ID..."
                    className="h-11 w-full sm:w-64 bg-background border border-white/5 rounded-2xl pl-11 pr-4 text-sm font-medium text-white placeholder:text-muted-foreground/50 focus:ring-2 focus:ring-blue-500/50 transition-all outline-none"
                    value={browserSearch}
                    onChange={(e) => setBrowserSearch(e.target.value)}
                  />
                </div>
                <button 
                  onClick={() => setIsBrowserOpen(false)} 
                  className="p-2.5 hover:bg-white/5 rounded-full transition-all group shrink-0"
                >
                  <X size={22} className="text-muted-foreground group-hover:text-white transition-colors" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto bg-muted/5">
              {browserLoading ? (
                <div className="h-full flex flex-col items-center justify-center gap-4 text-muted-foreground animate-in fade-in duration-500">
                  <div className="relative">
                    <RefreshCw className="h-12 w-12 animate-spin text-blue-500/50" />
                    <RefreshCw className="h-12 w-12 animate-spin text-blue-500 absolute inset-0 blur-sm opacity-50" />
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-sm font-black uppercase tracking-[0.2em] text-white">Connecting to API</span>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Retrieving latest service catalog</span>
                  </div>
                </div>
              ) : filteredBrowserServices.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-4 text-muted-foreground">
                  <div className="p-4 bg-white/5 rounded-full">
                    <Search className="h-10 w-10 text-white/20" />
                  </div>
                  <p className="text-base font-bold uppercase tracking-widest">No services match your search</p>
                </div>
              ) : (
                <div className="min-w-full inline-block align-middle">
                  <div className="overflow-hidden">
                    <table className="min-w-full divide-y divide-white/5">
                      <thead className="bg-muted/30 sticky top-0 z-10 backdrop-blur-md">
                        <tr>
                          <th className="px-6 py-4 text-left w-12">
                            <div className="flex items-center">
                              <input 
                                type="checkbox" 
                                className="w-4 h-4 rounded-md border-white/10 bg-white/5 text-blue-600 focus:ring-blue-500 focus:ring-offset-0 transition-all"
                                checked={selectedServiceIds.size === filteredBrowserServices.length && filteredBrowserServices.length > 0}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedServiceIds(new Set(filteredBrowserServices.map(s => s.provider_service_id)));
                                  } else {
                                    setSelectedServiceIds(new Set());
                                  }
                                }}
                              />
                            </div>
                          </th>
                          <th className="px-4 py-4 text-left text-[11px] font-black uppercase tracking-widest text-muted-foreground">ID / Name</th>
                          <th className="px-4 py-4 text-left text-[11px] font-black uppercase tracking-widest text-muted-foreground">Category</th>
                          <th className="px-4 py-4 text-right text-[11px] font-black uppercase tracking-widest text-muted-foreground">Rate</th>
                          <th className="px-4 py-4 text-right text-[11px] font-black uppercase tracking-widest text-muted-foreground">Limits</th>
                          <th className="px-6 py-4 text-right text-[11px] font-black uppercase tracking-widest text-muted-foreground">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {filteredBrowserServices.map((s) => (
                          <tr 
                            key={s.provider_service_id} 
                            className={`group cursor-pointer hover:bg-white/[0.02] transition-colors ${selectedServiceIds.has(s.provider_service_id) ? 'bg-blue-500/5' : ''}`}
                            onClick={() => toggleServiceSelection(s.provider_service_id)}
                          >
                            <td className="px-6 py-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                              <input 
                                type="checkbox" 
                                className="w-4 h-4 rounded-md border-white/10 bg-white/5 text-blue-600 focus:ring-blue-500 focus:ring-offset-0 transition-all"
                                checked={selectedServiceIds.has(s.provider_service_id)}
                                onChange={() => toggleServiceSelection(s.provider_service_id)}
                              />
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex flex-col">
                                <span className="text-[11px] font-mono font-bold text-muted-foreground">#{s.provider_service_id}</span>
                                <span className="text-base font-bold text-white leading-tight group-hover:text-blue-400 transition-colors">{s.name}</span>
                                {s.description && (
                                  <div className="flex items-center gap-1.5 mt-1 opacity-50 group-hover:opacity-100 transition-opacity">
                                    <Info className="h-3.5 w-3.5 text-muted-foreground" />
                                    <span className="text-[11px] text-muted-foreground truncate max-w-[300px]">{s.description}</span>
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <span className="text-[11px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg bg-white/5 border border-white/5 text-muted-foreground">
                                {s.category}
                              </span>
                            </td>
                            <td className="px-4 py-4 text-right whitespace-nowrap">
                              <div className="flex flex-col items-end">
                                <span className="text-base font-mono font-bold text-blue-400">${s.rate_per_1000_base.toFixed(4)}</span>
                                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Per 1k</span>
                              </div>
                            </td>
                            <td className="px-4 py-4 text-right whitespace-nowrap">
                              <div className="flex flex-col items-end">
                                <span className="text-[13px] font-bold text-white">{s.min_qty.toLocaleString()} - {s.max_qty.toLocaleString()}</span>
                                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Quantity</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-right whitespace-nowrap">
                              <div className="flex justify-end">
                                {selectedServiceIds.has(s.provider_service_id) ? (
                                  <div className="h-7 w-7 rounded-full bg-blue-500 flex items-center justify-center animate-in zoom-in duration-200">
                                    <Check className="h-4 w-4 text-white" />
                                  </div>
                                ) : (
                                  <div className="h-7 w-7 rounded-full border border-white/10 group-hover:border-blue-500/50 transition-colors" />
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
            <div className="p-6 border-t border-white/5 bg-muted/20 flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="flex items-center gap-3">
                <div className={`h-10 px-4 rounded-2xl flex items-center gap-2 border transition-all ${selectedServiceIds.size > 0 ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' : 'bg-white/5 border-white/5 text-muted-foreground'}`}>
                  <Download className="h-4 w-4" />
                  <span className="text-[11px] font-black uppercase tracking-widest">
                    {selectedServiceIds.size} Services Selected
                  </span>
                </div>
                {selectedServiceIds.size > 0 && (
                  <button 
                    onClick={() => setSelectedServiceIds(new Set())}
                    className="text-[11px] font-black uppercase tracking-widest text-muted-foreground hover:text-white transition-colors"
                  >
                    Clear All
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button 
                  onClick={() => setIsBrowserOpen(false)}
                  className="flex-1 sm:flex-initial h-11 px-6 rounded-2xl font-black uppercase tracking-widest text-[11px] text-muted-foreground hover:bg-white/5 hover:text-white transition-all"
                >
                  Close
                </button>
                <button 
                  onClick={handleImportSelected}
                  disabled={isImporting || selectedServiceIds.size === 0}
                  className="flex-1 sm:flex-initial h-11 px-8 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-2xl font-black uppercase tracking-widest text-[11px] text-white shadow-lg shadow-blue-500/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  {isImporting ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {isImporting ? `Importing (${importProgress.current}/${importProgress.total})` : 'Import Selected'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminPageShell>
  );
}
