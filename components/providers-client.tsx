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
import { createProvider, updateProvider, deleteProvider } from '@/app/admin/providers/actions';
import { Pencil, Trash2, Plus, X, RefreshCw } from 'lucide-react';
import { apiPost } from '@/utils/api/client';

interface Provider {
  id: number;
  name: string;
  api_url: string;
  api_key: string;
  status: string;
  latency_ms: number;
  error_rate: number;
}

interface ProvidersClientProps {
  initialProviders: Provider[];
}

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
      error_rate: 0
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
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Providers</h1>
        <button 
          onClick={handleOpenAdd}
          className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md text-sm font-medium flex items-center gap-2"
        >
          <Plus size={16} /> Add Provider
        </button>
      </div>
      <div className="mb-4">
        <button onClick={handleSyncAll} className="px-4 py-2 rounded-md border text-sm">
          Sync All Providers
        </button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>API URL</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Latency</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {initialProviders.map((prov) => (
              <TableRow key={prov.id}>
                <TableCell>{prov.id}</TableCell>
                <TableCell className="font-medium">{prov.name}</TableCell>
                <TableCell className="max-w-[200px] truncate">{prov.api_url}</TableCell>
                <TableCell>
                  <Badge variant={prov.status === 'active' ? 'default' : 'destructive'}>
                    {prov.status}
                  </Badge>
                </TableCell>
                <TableCell>{prov.latency_ms} ms</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <button onClick={() => handleSync(prov.id)} className="p-2 hover:bg-accent rounded-full" title="Sync Services">
                      <RefreshCw size={16} />
                    </button>
                    <button onClick={() => handleFetchBalance(prov.id)} className="p-2 hover:bg-accent rounded-full" title="Fetch Balance">
                      <span className="text-xs font-semibold">$</span>
                    </button>
                    <button onClick={() => handleOpenEdit(prov)} className="p-2 hover:bg-accent rounded-full">
                      <Pencil size={16} />
                    </button>
                    <button onClick={() => handleDelete(prov.id)} className="p-2 hover:bg-red-100 text-red-600 rounded-full">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-background rounded-lg shadow-lg w-full max-w-lg">
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-semibold">{currentProvider ? 'Edit Provider' : 'Add Provider'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-accent rounded-full">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Name</label>
                <input
                  name="name"
                  value={formData.name || ''}
                  onChange={handleChange}
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">API URL</label>
                <input
                  name="api_url"
                  value={formData.api_url || ''}
                  onChange={handleChange}
                  required
                  placeholder="https://example.com/api/v2"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">API Key</label>
                <input
                  name="api_key"
                  value={formData.api_key || ''}
                  onChange={handleChange}
                  type="password"
                  placeholder="Secret Key"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Status</label>
                <select
                  name="status"
                  value={formData.status || 'active'}
                  onChange={handleChange}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <option value="active">Active</option>
                    <option value="degraded">Degraded</option>
                    <option value="down">Down</option>
                </select>
              </div>

              <div className="flex justify-end pt-4">
                <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="mr-2 px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={loading}
                    className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md text-sm font-medium"
                >
                    {loading ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
