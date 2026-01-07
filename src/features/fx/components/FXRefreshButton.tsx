'use client'

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { RefreshCw, Clock } from 'lucide-react';
import { refreshFXRates, getLastFXAutoRefresh } from '../actions';

export default function FXRefreshButton() {
  const [loading, setLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<string | null>(null);

  useEffect(() => {
    getLastFXAutoRefresh().then(setLastRefresh);
  }, []);

  const handleRefresh = async () => {
    try {
      setLoading(true);
      const result = await refreshFXRates();
      if (result.success) {
        (window as any)?.bpToast?.show?.('FX rates updated successfully', 'success');
        getLastFXAutoRefresh().then(setLastRefresh);
      } else {
        (window as any)?.bpToast?.show?.(result.error || 'Failed to update FX rates', 'error');
      }
    } catch (error: any) {
      (window as any)?.bpToast?.show?.(error.message || 'An unexpected error occurred', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-6">
      {lastRefresh && (
        <div className="hidden lg:flex flex-col items-end">
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/50">Last Auto Refresh</span>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock size={14} className="text-blue-500/50" />
            <span className="text-[13px] font-bold">
              {new Date(lastRefresh).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </span>
          </div>
        </div>
      )}
      <Button 
        onClick={handleRefresh} 
        disabled={loading}
        className="gap-3 h-12 px-7 rounded-xl font-black uppercase tracking-widest text-[15px] shadow-xl shadow-blue-600/30"
      >
        <RefreshCw className={`h-6 w-6 ${loading ? 'animate-spin' : ''}`} /> 
        {loading ? 'Updating Rates...' : 'Refresh FX Rates'}
      </Button>
    </div>
  );
}
