'use client';

import { useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Percent, Plus, Pencil, Trash2, X } from 'lucide-react';
import { createPromotion, updatePromotion, deletePromotion } from '../actions';
import { useRouter } from 'next/navigation';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { ClientPortal } from '@/components/ui/client-portal';
import { useModalDismiss } from '@/lib/shared/use-modal-dismiss';
import { toast } from '@/lib/shared/utils';

interface Promo {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  discount_value: number;
  min_order_amount: number;
  max_uses: number | null;
  per_user_limit: number;
  current_uses: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

const _INITIAL_FORM = {
  code: '',
  type: 'fixed' as const,
  discount_value: 0,
  min_order_amount: 0,
  max_uses: null as number | null,
  per_user_limit: 1,
  is_active: true,
  expires_at: '',
};

interface PromotionsClientProps {
  initialPromos: Promo[];
}

export default function PromotionsClient({ initialPromos }: PromotionsClientProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPromo, setCurrentPromo] = useState<Promo | null>(null);
  const [formData, setFormData] = useState<Partial<Promo>>({
    code: '',
    type: 'percent',
    discount_value: 0,
    max_uses: null,
    per_user_limit: 1,
    expires_at: null,
    is_active: true
  });
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const modalRef = useModalDismiss<HTMLDivElement>(isModalOpen, () => setIsModalOpen(false));

  const handleOpenAdd = () => {
    setCurrentPromo(null);
    setFormData({
      code: '',
      type: 'percent',
      discount_value: 0,
      max_uses: null,
      per_user_limit: 1,
      expires_at: null,
      is_active: true
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (promo: Promo) => {
    setCurrentPromo(promo);
    setFormData({ ...promo });
    setIsModalOpen(true);
  };

  const handleDelete = async (code: string) => {
    if (!confirm(`Are you sure you want to delete promo code "${code}"?`)) return;
    
    try {
      const res = await deletePromotion(code);
      if (res.success) {
        (window as any)?.bpToast?.show?.('Promotion deleted successfully', 'success');
        router.refresh();
      } else {
        (window as any)?.bpToast?.show?.(res.error || 'Failed to delete promotion', 'error');
      }
    } catch (error) {
      console.error(error);
      toast.error('Failed to delete promotion');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = currentPromo 
        ? await updatePromotion(currentPromo.code, formData)
        : await createPromotion(formData);

      if (res.success) {
        (window as any)?.bpToast?.show?.(
          `Promotion ${currentPromo ? 'updated' : 'created'} successfully`, 
          'success'
        );
        setIsModalOpen(false);
        router.refresh();
      } else {
        (window as any)?.bpToast?.show?.(res.error || 'Failed to save promotion', 'error');
      }
    } catch (error) {
      console.error(error);
      toast.error('Failed to save promotion');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AdminPageShell
        title="Promotions"
        subtitle="Create and manage discount codes and special offers."
        actions={
          <Button onClick={handleOpenAdd} className="gap-2 h-10 px-5 rounded-xl font-black uppercase tracking-widest shadow-lg shadow-blue-600/20 text-[11px]">
            <Plus className="h-4 w-4" /> Add Promotion
          </Button>
        }
      >
        <div className="border rounded-xl bg-card/50 overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow>
                  <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12">Code</TableHead>
                  <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12">Type</TableHead>
                  <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12">Value</TableHead>
                  <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12 hidden sm:table-cell">Max Uses</TableHead>
                  <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12 hidden md:table-cell">Per User</TableHead>
                  <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12">Status</TableHead>
                  <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap h-12">Validity</TableHead>
                  <TableHead className="font-black uppercase text-[11px] tracking-widest whitespace-nowrap text-right h-12">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialPromos.map((p) => (
                  <TableRow key={p.code} className="group hover:bg-muted/10">
                    <TableCell className="py-3 font-mono font-bold text-blue-500/80 uppercase text-[13px]">{p.code}</TableCell>
                    <TableCell className="py-3">
                      <Badge variant="outline" className="uppercase text-[10px] font-black px-2 py-0.5 h-5">
                        {p.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3 font-black text-[13px]">
                      {p.type === 'percent' ? `${p.discount_value}%` : `₦${p.discount_value}`}
                    </TableCell>
                    <TableCell className="py-3 hidden sm:table-cell font-bold text-muted-foreground/60 text-[12px]">{p.max_uses ?? '∞'}</TableCell>
                    <TableCell className="py-3 hidden md:table-cell font-bold text-muted-foreground/60 text-[12px]">{p.per_user_limit ?? 1}</TableCell>
                    <TableCell className="py-3">
                      <Badge variant={p.is_active ? 'default' : 'secondary'} className="uppercase text-[10px] font-black px-2 py-0.5 h-5">
                        {p.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3 text-[11px] font-black text-muted-foreground/50 uppercase tracking-widest">
                      NOW <span className="mx-1">→</span> 
                      {(p.expires_at && new Date(p.expires_at).toLocaleDateString()) || 'FOREVER'}
                    </TableCell>
                    <TableCell className="py-3 text-right">
                      <div className="flex justify-end gap-1 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
                        <Button onClick={() => handleOpenEdit(p)} variant="ghost" size="icon" aria-label={`Edit promo ${p.code}`} className="h-9 w-9 rounded-full">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button onClick={() => handleDelete(p.code)} variant="ghost" size="icon" aria-label={`Delete promo ${p.code}`} className="h-9 w-9 rounded-full text-red-500/70 hover:text-red-500">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {initialPromos.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-16 text-muted-foreground/40 text-[11px] font-black uppercase tracking-widest">
                      <Percent className="h-10 w-10 mx-auto mb-3 opacity-10" />
                      No promotions found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </AdminPageShell>

      {isModalOpen && (
        <ClientPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-200"
            onMouseDown={(e) => { if (e.target === e.currentTarget) setIsModalOpen(false); }}
          >
          <div ref={modalRef} className="bg-background rounded-2xl shadow-2xl w-full max-w-[420px] max-h-[85vh] flex flex-col overflow-hidden border border-white/10 animate-in slide-in-from-bottom-4 duration-300">
            <div className="flex justify-between items-center p-5 sm:p-6 border-b border-white/5 bg-muted/30 shrink-0">
              <div>
                <h2 className="text-lg font-black uppercase tracking-tight">{currentPromo ? 'Edit Promotion' : 'New Promotion'}</h2>
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">Configure discount codes</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} aria-label="Close dialog" className="p-2 hover:bg-white/10 rounded-full transition-all active:scale-90">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">Promo Code</Label>
                  <Input
                    value={formData.code || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value.toUpperCase() }))}
                    disabled={!!currentPromo}
                    required
                    placeholder="E.G. NEWYEAR2024"
                    className="h-11 bg-muted/40 border border-white/10 rounded-xl px-4 text-[13px] font-bold uppercase"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">Discount Type</Label>
                  <div className="relative">
                    <select
                      value={formData.type}
                      onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value as any }))}
                      className="w-full h-11 bg-muted/40 border border-white/10 rounded-xl px-4 text-[13px] font-medium focus:ring-2 focus:ring-blue-500/50 outline-none appearance-none"
                    >
                      <option value="percent">Percentage (%)</option>
                      <option value="fixed">Fixed (₦)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">Discount Value</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.discount_value ?? ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, discount_value: e.target.value === '' ? 0 : parseFloat(e.target.value) || 0 }))}
                    required
                    className="h-11 bg-muted/40 border border-white/10 rounded-xl px-4 text-[13px] font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">Max Uses</Label>
                  <Input
                    type="number"
                    value={formData.max_uses ?? ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, max_uses: e.target.value === '' ? 0 : parseInt(e.target.value) || 0 }))}
                    placeholder="Unlimited"
                    className="h-11 bg-muted/40 border border-white/10 rounded-xl px-4 text-[13px] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">Expires At</Label>
                  <Input
                    type="datetime-local"
                    value={formData.expires_at ? new Date(formData.expires_at).toISOString().slice(0, 16) : ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, expires_at: e.target.value || null }))}
                    className="h-11 bg-muted/40 border border-white/10 rounded-xl px-4 text-[13px] font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <input
                  type="checkbox"
                  id="active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                  className="w-4 h-4 rounded border-white/20 bg-muted/50 text-blue-500 focus:ring-offset-0 focus:ring-2 focus:ring-blue-500/50"
                />
                <Label htmlFor="active" className="text-[11px] font-black uppercase tracking-widest cursor-pointer">Active Promotion</Label>
              </div>

              <div className="pt-2">
                <Button type="submit" className="w-full h-11 rounded-xl font-black uppercase tracking-widest text-[11px] shadow-lg shadow-blue-600/20" disabled={loading}>
                  {loading ? 'Saving...' : currentPromo ? 'Update Promotion' : 'Create Promotion'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </ClientPortal>
      )}
    </>
  );
}
