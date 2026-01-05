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
  const [rate, setRate] = useState(r.rate);
  const [spread, setSpread] = useState(r.spread_pct);

  const handleSave = async () => {
    try {
      setLoading(true);
      const result = await updateFXRate(r.target_currency, rate, spread);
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
        <td className="px-4 py-2.5 align-middle font-bold text-[11px]">{r.base_currency}</td>
        <td className="px-4 py-2.5 align-middle font-bold text-[11px]">{r.target_currency}</td>
        <td className="px-4 py-2.5 align-middle">
          <Input 
            type="number" 
            value={rate} 
            onChange={(e) => setRate(parseFloat(e.target.value))}
            className="h-7 w-20 font-black text-[10px] bg-muted/30 border-none"
            step="0.0001"
          />
        </td>
        <td className="px-4 py-2.5 align-middle">
          <div className="flex items-center gap-1">
            <Input 
              type="number" 
              value={spread} 
              onChange={(e) => setSpread(parseFloat(e.target.value))}
              className="h-7 w-14 font-black text-[10px] bg-muted/30 border-none"
              step="0.1"
            />
            <span className="text-[8px] font-black uppercase">%</span>
          </div>
        </td>
        <td className="px-4 py-2.5 align-middle hidden sm:table-cell text-[8px] text-muted-foreground uppercase tracking-widest font-bold">
          {r.source}
        </td>
        <td className="px-4 py-2.5 align-middle text-right flex justify-end gap-1">
          <Button size="icon" variant="ghost" className="h-7 w-7 text-green-500 hover:bg-green-500/10" onClick={handleSave} disabled={loading}>
            <Check className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500 hover:bg-red-500/10" onClick={() => setIsEditing(false)} disabled={loading}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-b transition-colors hover:bg-muted/50 group">
      <td className="px-4 py-2.5 align-middle font-bold text-[11px]">{r.base_currency}</td>
      <td className="px-4 py-2.5 align-middle font-bold text-[11px]">{r.target_currency}</td>
      <td className="px-4 py-2.5 align-middle font-black text-[11px]">{r.rate}</td>
      <td className="px-4 py-2.5 align-middle">
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[8px] font-black bg-blue-500/10 text-blue-500 uppercase">
          {r.spread_pct}%
        </span>
      </td>
      <td className="px-4 py-2.5 align-middle hidden sm:table-cell text-[8px] text-muted-foreground uppercase tracking-widest font-bold">
        {r.source}
      </td>
      <td className="px-4 py-2.5 align-middle text-right">
        <div className="flex justify-end items-center gap-3">
          <span className="text-[9px] text-muted-foreground whitespace-nowrap uppercase font-bold tracking-tight">
            {new Date(r.updated_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
          </span>
          <Button 
            size="icon" 
            variant="ghost" 
            className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={() => setIsEditing(true)}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  );
}
