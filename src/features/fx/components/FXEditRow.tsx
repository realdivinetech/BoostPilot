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
        <td className="p-4 align-middle font-bold">{r.base_currency}</td>
        <td className="p-4 align-middle font-bold">{r.target_currency}</td>
        <td className="p-4 align-middle">
          <Input 
            type="number" 
            value={rate} 
            onChange={(e) => setRate(parseFloat(e.target.value))}
            className="h-8 w-24 font-black text-xs"
            step="0.0001"
          />
        </td>
        <td className="p-4 align-middle">
          <div className="flex items-center gap-1">
            <Input 
              type="number" 
              value={spread} 
              onChange={(e) => setSpread(parseFloat(e.target.value))}
              className="h-8 w-16 font-black text-xs"
              step="0.1"
            />
            <span className="text-[10px] font-black">%</span>
          </div>
        </td>
        <td className="p-4 align-middle hidden sm:table-cell text-xs text-muted-foreground uppercase tracking-widest font-bold">
          {r.source}
        </td>
        <td className="p-4 align-middle text-right flex justify-end gap-2">
          <Button size="icon" variant="ghost" className="h-8 w-8 text-green-500" onClick={handleSave} disabled={loading}>
            <Check className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8 text-red-500" onClick={() => setIsEditing(false)} disabled={loading}>
            <X className="h-4 w-4" />
          </Button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-b transition-colors hover:bg-muted/50 group">
      <td className="p-4 align-middle font-bold">{r.base_currency}</td>
      <td className="p-4 align-middle font-bold">{r.target_currency}</td>
      <td className="p-4 align-middle font-black">{r.rate}</td>
      <td className="p-4 align-middle">
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black bg-blue-500/10 text-blue-500 uppercase">
          {r.spread_pct}%
        </span>
      </td>
      <td className="p-4 align-middle hidden sm:table-cell text-xs text-muted-foreground uppercase tracking-widest font-bold">
        {r.source}
      </td>
      <td className="p-4 align-middle text-right">
        <div className="flex justify-end items-center gap-4">
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {new Date(r.updated_at).toLocaleString()}
          </span>
          <Button 
            size="icon" 
            variant="ghost" 
            className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={() => setIsEditing(true)}
          >
            <Edit2 className="h-4 w-4" />
          </Button>
        </div>
      </td>
    </tr>
  );
}
