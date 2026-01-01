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

interface Promo {
  code: string;
  discount_type: 'percent' | 'fixed';
  value: number;
  max_uses: number | null;
  per_user_limit: number;
  starts_at: string | null;
  ends_at: string | null;
  active: boolean;
  created_at: string;
}

interface PromotionsClientProps {
  initialPromos: Promo[];
}

export default function PromotionsClient({ initialPromos }: PromotionsClientProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPromo, setCurrentPromo] = useState<Promo | null>(null);
  const [formData, setFormData] = useState<Partial<Promo>>({
    code: '',
    discount_type: 'percent',
    value: 0,
    max_uses: null,
    per_user_limit: 1,
    starts_at: null,
    ends_at: null,
    active: true
  });
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleOpenAdd = () => {
    setCurrentPromo(null);
    setFormData({
      code: '',
      discount_type: 'percent',
      value: 0,
      max_uses: null,
      per_user_limit: 1,
      starts_at: null,
      ends_at: null,
      active: true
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
          <Button onClick={handleOpenAdd} className="gap-2 h-12 px-6 rounded-xl font-black uppercase tracking-widest shadow-xl shadow-blue-600/20">
            <Plus className="h-4 w-4" /> Add Promotion
          </Button>
        }
      >
        <div className="border rounded-xl bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Code</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Type</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Value</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap hidden sm:table-cell">Max Uses</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap hidden md:table-cell">Per User</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Status</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Validity</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialPromos.map((p) => (
                  <TableRow key={p.code} className="group">
                    <TableCell className="font-mono font-bold text-blue-500 uppercase">{p.code}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase text-[9px] font-black">
                        {p.discount_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-black text-lg">
                      {p.discount_type === 'percent' ? `${p.value}%` : `$${p.value}`}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell font-medium text-muted-foreground">{p.max_uses ?? '∞'}</TableCell>
                    <TableCell className="hidden md:table-cell font-medium text-muted-foreground">{p.per_user_limit ?? 1}</TableCell>
                    <TableCell>
                      <Badge variant={p.active ? 'default' : 'secondary'} className="uppercase text-[9px] font-black">
                        {p.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                      {(p.starts_at && new Date(p.starts_at).toLocaleDateString()) || 'NOW'} 
                      <span className="mx-1">→</span> 
                      {(p.ends_at && new Date(p.ends_at).toLocaleDateString()) || 'FOREVER'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button onClick={() => handleOpenEdit(p)} variant="ghost" size="icon" className="h-8 w-8">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button onClick={() => handleDelete(p.code)} variant="ghost" size="icon" className="h-8 w-8 text-red-500">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {initialPromos.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-20 text-muted-foreground text-[10px] font-black uppercase tracking-widest">
                      <Percent className="h-10 w-10 mx-auto mb-4 opacity-10" />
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
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-background rounded-[32px] shadow-2xl w-full max-w-lg overflow-hidden border border-white/10 animate-in slide-in-from-bottom-8 duration-300">
            <div className="flex justify-between items-center p-8 border-b border-white/5 bg-muted/30">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight">{currentPromo ? 'Edit Promotion' : 'New Promotion'}</h2>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">Configure discount codes</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-3 hover:bg-white/10 rounded-2xl transition-all active:scale-90">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Promo Code</Label>
                  <Input
                    value={formData.code || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value.toUpperCase() }))}
                    disabled={!!currentPromo}
                    required
                    placeholder="E.G. NEWYEAR2024"
                    className="h-12 bg-muted/50 border border-white/5 rounded-2xl px-4 text-sm font-bold uppercase"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Discount Type</Label>
                  <select
                    value={formData.discount_type}
                    onChange={(e) => setFormData(prev => ({ ...prev, discount_type: e.target.value as any }))}
                    className="w-full h-12 bg-muted/50 border border-white/5 rounded-2xl px-4 text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none appearance-none"
                  >
                    <option value="percent">Percentage (%)</option>
                    <option value="fixed">Fixed Amount ($)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Discount Value</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.value || 0}
                    onChange={(e) => setFormData(prev => ({ ...prev, value: parseFloat(e.target.value) }))}
                    required
                    className="h-12 bg-muted/50 border border-white/5 rounded-2xl px-4 text-sm font-mono"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Max Total Uses</Label>
                  <Input
                    type="number"
                    value={formData.max_uses || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, max_uses: e.target.value ? parseInt(e.target.value) : null }))}
                    placeholder="Unlimited"
                    className="h-12 bg-muted/50 border border-white/5 rounded-2xl px-4 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Starts At</Label>
                  <Input
                    type="date"
                    value={formData.starts_at ? formData.starts_at.split('T')[0] : ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, starts_at: e.target.value ? new Date(e.target.value).toISOString() : null }))}
                    className="h-12 bg-muted/50 border border-white/5 rounded-2xl px-4 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Ends At</Label>
                  <Input
                    type="date"
                    value={formData.ends_at ? formData.ends_at.split('T')[0] : ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, ends_at: e.target.value ? new Date(e.target.value).toISOString() : null }))}
                    className="h-12 bg-muted/50 border border-white/5 rounded-2xl px-4 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center gap-4 pt-4 border-t border-white/5">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="active"
                    checked={formData.active}
                    onChange={(e) => setFormData(prev => ({ ...prev, active: e.target.checked }))}
                    className="w-4 h-4 rounded border-white/10 bg-muted/50 text-blue-600 focus:ring-blue-500"
                  />
                  <Label htmlFor="active" className="text-[10px] font-black uppercase tracking-widest cursor-pointer">Active</Label>
                </div>
                <div className="flex items-center gap-2 ml-auto">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Per User Limit:</Label>
                  <Input
                    type="number"
                    value={formData.per_user_limit || 1}
                    onChange={(e) => setFormData(prev => ({ ...prev, per_user_limit: parseInt(e.target.value) }))}
                    className="w-20 h-10 bg-muted/50 border border-white/5 rounded-xl px-3 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)} className="flex-1 h-14 rounded-2xl font-black uppercase tracking-widest">
                  Cancel
                </Button>
                <Button type="submit" disabled={loading} className="flex-1 h-14 px-8 rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-blue-600/20">
                  {loading ? 'Saving...' : currentPromo ? 'Update Promotion' : 'Create Promotion'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
