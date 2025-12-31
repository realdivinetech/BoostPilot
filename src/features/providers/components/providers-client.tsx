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
import { Pencil, Trash2, Plus, X, RefreshCw, Globe, Key, Activity, Coins } from 'lucide-react';
import { apiPost } from '@/lib/api/client';
import { Provider, ProvidersClientProps } from '@/lib/shared/types';

export default function ProvidersClient({ initialProviders }: ProvidersClientProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentProvider, setCurrentProvider] = useState<Provider | null>(null);
  const [formData, setFormData] = useState<Partial<Provider>>({});
  const [loading, setLoading] = useState(false);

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
      try {
        await deleteProvider(id);
      } catch (e) {
        alert('Failed to delete provider');
        console.error(e);
      }
    }
  };

  const handleSync = async (id: number) => {
    try {
      const data = await apiPost(`/api/providers/${id}/services/sync`);
      (window as any)?.bpToast?.show?.(`Synced: +${data.inserted} • ~${data.updated}`, 'success');
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to sync services', 'error');
    }
  };

  const handleSyncAll = async () => {
    try {
      const data = await apiPost(`/api/providers/sync-all`);
      (window as any)?.bpToast?.show?.(`Synced ${data.providers} providers: +${data.inserted} • ~${data.updated}`, 'success');
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to sync all providers', 'error');
    }
  };

  const handleFetchBalance = async (id: number) => {
    try {
      const data = await apiPost(`/api/providers/${id}/balance`, undefined);
      (window as any)?.bpToast?.show?.(`Balance: ${data.balance} ${data.currency}`, 'success');
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to fetch balance', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (currentProvider) {
        await updateProvider(currentProvider.id, formData);
      } else {
        await createProvider(formData);
      }
      setIsModalOpen(false);
    } catch (e) {
      alert('Failed to save provider');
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
      subtitle="Manage external SMM API providers."
      actions={
        <div className="flex items-center gap-2">
          <Button onClick={handleSyncAll} variant="outline" size="sm" className="hidden sm:flex gap-2">
            <RefreshCw className="h-4 w-4" /> Sync All
          </Button>
          <Button onClick={handleOpenAdd} size="sm" className="gap-2">
            <Plus className="h-4 w-4" /> Add Provider
          </Button>
        </div>
      }
    >
      <div className="border rounded-xl bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">ID</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Name</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap hidden md:table-cell">API URL</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Status</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap hidden sm:table-cell">Latency</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {initialProviders.map((prov) => (
                <TableRow key={prov.id} className="group">
                  <TableCell className="font-medium text-muted-foreground">#{prov.id}</TableCell>
                  <TableCell className="font-bold">{prov.name}</TableCell>
                  <TableCell className="hidden md:table-cell max-w-[200px] truncate text-muted-foreground text-xs">{prov.api_url}</TableCell>
                  <TableCell>
                    <Badge variant={prov.status === 'active' ? 'default' : 'destructive'} className="uppercase text-[9px] font-black">
                      {prov.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-xs font-medium">{prov.latency_ms}ms</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <Button onClick={() => handleSync(prov.id)} variant="ghost" size="icon" className="h-8 w-8" title="Sync Services">
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                      <Button onClick={() => handleFetchBalance(prov.id)} variant="ghost" size="icon" className="h-8 w-8" title="Fetch Balance">
                        <Coins className="h-4 w-4" />
                      </Button>
                      <Button onClick={() => handleOpenEdit(prov)} variant="ghost" size="icon" className="h-8 w-8">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button onClick={() => handleDelete(prov.id)} variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-500/10">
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

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="bg-background rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border">
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-black uppercase tracking-tight">{currentProvider ? 'Edit Provider' : 'New Provider'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-accent rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Provider Name</label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    name="name"
                    value={formData.name || ''}
                    onChange={handleChange}
                    required
                    placeholder="e.g. SMM Main"
                    className="w-full h-11 bg-muted/50 border-none rounded-xl pl-10 pr-4 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Default Markup %</label>
                <div className="relative">
                  <Coins className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    name="markup_pct"
                    type="number"
                    step="0.01"
                    value={formData.markup_pct || 0}
                    onChange={handleChange}
                    required
                    placeholder="0.00"
                    className="w-full h-11 bg-muted/50 border-none rounded-xl pl-10 pr-4 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">API Endpoint</label>
                <input
                  name="api_url"
                  value={formData.api_url || ''}
                  onChange={handleChange}
                  required
                  placeholder="https://provider.com/api/v2"
                  className="w-full h-11 bg-muted/50 border-none rounded-xl px-4 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">API Key</label>
                <div className="relative">
                  <Key className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    name="api_key"
                    value={formData.api_key || ''}
                    onChange={handleChange}
                    type="password"
                    placeholder="Enter provider API key"
                    className="w-full h-11 bg-muted/50 border-none rounded-xl pl-10 pr-4 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Status</label>
                <div className="relative">
                  <Activity className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <select
                    name="status"
                    value={formData.status || 'active'}
                    onChange={handleChange}
                    className="w-full h-11 bg-muted/50 border-none rounded-xl pl-10 pr-4 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none appearance-none"
                  >
                    <option value="active">Active</option>
                    <option value="degraded">Degraded</option>
                    <option value="down">Down</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 h-12 rounded-xl font-black uppercase tracking-widest"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading}
                  className="flex-2 h-12 px-8 rounded-xl font-black uppercase tracking-widest"
                >
                  {loading ? 'Saving...' : 'Save Provider'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminPageShell>
  );
}
