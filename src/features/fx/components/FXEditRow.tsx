'use client'

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Edit2, Check, X } from 'lucide-react';
import { updateFXRate } from '../actions';

interface FXEditRowProps {
  rate: {
    base_currency: string;
    target_currency: string;
    rate: number;
    spread_pct: number;
    source: string;
    updated_at: string;
  };
}

export default function FXEditRow({ rate: r }: FXEditRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rate, setRate] = useState<number | string>(r.rate);
  const [spread, setSpread] = useState<number | string>(r.spread_pct);

  const handleSave = async () => {
    try {
      setLoading(true);
      const result = await updateFXRate(r.target_currency, Number(rate) || 0, Number(spread) || 0);
      if (result.success) {
        (window as any)?.bpToast?.show?.('FX rate updated', 'success');
        setIsEditing(false);
      } else {
        (window as any)?.bpToast?.show?.(result.error || 'Update failed', 'error');
      }
    } catch (err: any) {
      (window as any)?.bpToast?.show?.(err.message || 'Error occurred', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (isEditing) {
    return (
      <tr className="border-b transition-colors hover:bg-muted/50">
        <td className="px-8 py-6 align-middle font-black text-[15px]">{r.base_currency}</td>
        <td className="px-8 py-6 align-middle font-black text-[15px]">{r.target_currency}</td>
        <td className="px-8 py-6 align-middle">
          <Input 
            type="number" 
            value={rate ?? ''} 
            onChange={(e) => setRate(e.target.value === '' ? '' : parseFloat(e.target.value) || 0)}
            className="h-12 w-32 font-black text-[15px] bg-muted/30 border-none rounded-xl focus:ring-2 focus:ring-blue-500/50 transition-all"
            step="0.0001"
          />
        </td>
        <td className="px-8 py-6 align-middle">
          <div className="flex items-center gap-3">
            <Input 
              type="number" 
              value={spread ?? ''} 
              onChange={(e) => setSpread(e.target.value === '' ? '' : parseFloat(e.target.value) || 0)}
              className="h-12 w-24 font-black text-[15px] bg-muted/30 border-none rounded-xl focus:ring-2 focus:ring-blue-500/50 transition-all"
              step="0.1"
            />
            <span className="text-[14px] font-black uppercase text-muted-foreground">%</span>
          </div>
        </td>
        <td className="px-8 py-6 align-middle hidden sm:table-cell text-[13px] text-muted-foreground uppercase tracking-widest font-black">
          {r.source}
        </td>
        <td className="px-8 py-6 align-middle text-right flex justify-end gap-3">
          <Button size="icon" variant="ghost" className="h-11 w-11 text-green-500 hover:bg-green-500/10 rounded-xl" onClick={handleSave} disabled={loading}>
            <Check className="h-6 w-6" />
          </Button>
          <Button size="icon" variant="ghost" className="h-11 w-11 text-red-500 hover:bg-red-500/10 rounded-xl" onClick={() => setIsEditing(false)} disabled={loading}>
            <X className="h-6 w-6" />
          </Button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-b transition-colors hover:bg-muted/50 group">
      <td className="px-8 py-6 align-middle font-black text-[15px]">{r.base_currency}</td>
      <td className="px-8 py-6 align-middle font-black text-[15px]">{r.target_currency}</td>
      <td className="px-8 py-6 align-middle font-black text-[16px] text-blue-500">{r.rate}</td>
      <td className="px-8 py-6 align-middle">
        <span className="inline-flex items-center px-3 py-1.5 rounded-xl text-[13px] font-black bg-blue-500/10 text-blue-500 uppercase tracking-widest shadow-sm">
          {r.spread_pct}%
        </span>
      </td>
      <td className="px-8 py-6 align-middle hidden sm:table-cell text-[13px] text-muted-foreground uppercase tracking-widest font-black">
        {r.source}
      </td>
      <td className="px-8 py-6 align-middle text-right">
        <div className="flex justify-end items-center gap-6">
          <span className="text-[13px] text-muted-foreground whitespace-nowrap uppercase font-black tracking-widest opacity-60">
            {new Date(r.updated_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
          </span>
          <button 
            onClick={() => setIsEditing(true)}
            className="p-3.5 hover:bg-blue-500/10 hover:text-blue-500 rounded-xl opacity-0 group-hover:opacity-100 transition-all active:scale-90"
          >
            <Edit2 size={22} />
          </button>
        </div>
      </td>
    </tr>
  );
}
