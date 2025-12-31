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
import { createService, updateService, deleteService } from '@/app/admin/services/actions';
import { Pencil, Trash2, Plus, X, Download } from 'lucide-react';
import { apiGet, apiPost } from '@/utils/api/client';
import AdminPageShell from './AdminPageShell';
import { Button } from '@/components/ui/button';

interface Service {
  id: number;
  name: string;
  category: string;
  rate_per_1000_base: number;
  min_qty: number;
  max_qty: number;
  is_active: boolean;
  provider_id: number | null;
  provider_service_id: string;
  markup_pct: number;
  eta_hint: string | null;
  description?: string;
}

interface Provider {
  id: number;
  name: string;
}

interface ServicesClientProps {
  initialServices: Service[];
  providers: Provider[];
}

export default function ServicesClient({ initialServices, providers }: ServicesClientProps) {
  const [services, setServices] = useState<Service[]>(initialServices);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentService, setCurrentService] = useState<Service | null>(null);
  const [formData, setFormData] = useState<Partial<Service>>({});
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'manual' | 'automatic'>('manual');
  const [providerServices, setProviderServices] = useState<any[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<number | null>(null);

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
      eta_hint: ''
    });
    setIsModalOpen(true);
    setMode('manual');
    setProviderServices([]);
    setSelectedProvider(providers.length > 0 ? providers[0].id : null);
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    let val: any = value;
    if (type === 'number') {
      val = parseFloat(value);
    } else if (type === 'checkbox') {
        // Cast to HTMLInputElement to access checked property
        val = (e.target as HTMLInputElement).checked;
    }
    
    // Handle specific fields that might need parsing
    if (name === 'provider_id') val = parseInt(value) || null;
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
      alert('Select a provider');
      return;
    }
    try {
      setLoading(true);
      const data = await apiGet(`/api/providers/${selectedProvider}/services`);
      setProviderServices(data.services || []);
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
      }));
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to prefill service', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminPageShell 
      title="Services" 
      actions={
        <Button onClick={handleOpenAdd} className="gap-2">
          <Plus className="h-4 w-4" /> Add Service
        </Button>
      }
    >
      <div className="border rounded-xl bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">ID</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Name</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Category</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Rate (Base)</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap hidden md:table-cell">Min/Max</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Status</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap hidden lg:table-cell">Provider</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {initialServices.map((svc) => (
                <TableRow key={svc.id} className="group">
                  <TableCell className="font-mono text-[10px] text-muted-foreground whitespace-nowrap">{svc.id}</TableCell>
                  <TableCell className="font-bold min-w-[200px]">{svc.name}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Badge variant="outline" className="uppercase text-[9px] font-black">{svc.category}</Badge>
                  </TableCell>
                  <TableCell className="font-bold whitespace-nowrap text-xs">${svc.rate_per_1000_base.toFixed(2)}</TableCell>
                  <TableCell className="hidden md:table-cell text-[10px] whitespace-nowrap">{svc.min_qty} - {svc.max_qty}</TableCell>
                  <TableCell>
                    {svc.is_active ? (
                      <Badge variant="default" className="uppercase text-[9px] font-black bg-green-500 hover:bg-green-600">Active</Badge>
                    ) : (
                      <Badge variant="secondary" className="uppercase text-[9px] font-black">Inactive</Badge>
                    )}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="text-xs font-medium">{providers.find(p => p.id === svc.provider_id)?.name || 'N/A'}</span>
                      <span className="text-[10px] text-muted-foreground">ID: {svc.provider_service_id}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <Button onClick={() => handleOpenEdit(svc)} variant="ghost" size="icon" className="h-8 w-8">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button onClick={() => handleDelete(svc.id)} variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600">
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

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-background rounded-lg shadow-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-semibold">{currentService ? 'Edit Service' : 'Add Service'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-accent rounded-full">
                <X size={20} />
              </button>
            </div>
            {mode === 'automatic' && providerServices.length > 0 && (
              <div className="mt-4">
                <label className="text-sm font-medium">Provider Services</label>
                <div className="mt-2 max-h-40 overflow-y-auto border rounded-md">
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
                          provider_service_id: s.provider_service_id,
                        }))
                      }
                      className="w-full text-left px-3 py-2 hover:bg-accent text-sm transition-colors"
                    >
                      {s.name} • {s.category} • ${s.rate_per_1000_base}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {loading && (
              <div className="fixed inset-0 bg-black/20 flex items-center justify-center">
                <div className="bp-spinner"></div>
              </div>
            )}
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="col-span-2 flex items-center gap-4">
                <label className={`px-3 py-1 rounded-md border ${mode === 'manual' ? 'bg-accent' : ''}`}>
                  <input
                    type="radio"
                    name="mode"
                    value="manual"
                    checked={mode === 'manual'}
                    onChange={() => setMode('manual')}
                    className="mr-2"
                  />
                  Manual
                </label>
                <label className={`px-3 py-1 rounded-md border ${mode === 'automatic' ? 'bg-accent' : ''}`}>
                  <input
                    type="radio"
                    name="mode"
                    value="automatic"
                    checked={mode === 'automatic'}
                    onChange={() => setMode('automatic')}
                    className="mr-2"
                  />
                  Automatic
                </label>
                {mode === 'automatic' && (
                  <button
                    type="button"
                    onClick={fetchProviderServices}
                    className="ml-auto px-3 py-2 rounded-md border flex items-center gap-2 text-sm"
                  >
                    <Download size={16} /> Load from Provider
                  </button>
                )}
              </div>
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
                  <label className="text-sm font-medium">Category</label>
                  <input
                    name="category"
                    value={formData.category || ''}
                    onChange={handleChange}
                    required
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Rate ($ per 1000)</label>
                  <input
                    type="number"
                    step="0.0001"
                    name="rate_per_1000_base"
                    value={formData.rate_per_1000_base || 0}
                    onChange={handleChange}
                    required
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>
                <div className="space-y-2">
                    <label className="text-sm font-medium">Markup %</label>
                    <input
                        type="number"
                        step="0.01"
                        name="markup_pct"
                        value={formData.markup_pct || 0}
                        onChange={handleChange}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Min Quantity</label>
                  <input
                    type="number"
                    name="min_qty"
                    value={formData.min_qty || 0}
                    onChange={handleChange}
                    required
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Max Quantity</label>
                  <input
                    type="number"
                    name="max_qty"
                    value={formData.max_qty || 0}
                    onChange={handleChange}
                    required
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Provider</label>
                <select
                  name="provider_id"
                  value={formData.provider_id || ''}
                  onChange={handleChange}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">Select Provider</option>
                  {providers.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Provider Service ID</label>
                <input
                  name="provider_service_id"
                  value={formData.provider_service_id || ''}
                  onChange={handleChange}
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={prefillFromProviderId}
                  className="mt-2 px-3 py-2 rounded-md border text-sm"
                >
                  Prefill from Provider
                </button>
              </div>
              <div className="space-y-2 col-span-2">
                <label className="text-sm font-medium">ETA Hint</label>
                <input
                  name="eta_hint"
                    value={formData.eta_hint || ''}
                    onChange={handleChange}
                    placeholder="e.g. Instant - 1 hour"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>
                <div className="space-y-2 col-span-2">
                  <label className="text-sm font-medium">Description</label>
                  <textarea
                    name="description"
                    value={formData.description || ''}
                    onChange={handleTextAreaChange}
                    rows={4}
                    placeholder="Details shown to users in the bot"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <input
                    type="checkbox"
                    id="is_active"
                    name="is_active"
                    checked={formData.is_active || false}
                    onChange={handleCheckboxChange}
                    className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                />
                <label htmlFor="is_active" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Active
                </label>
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
    </AdminPageShell>
  );
}
