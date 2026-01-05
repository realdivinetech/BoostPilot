'use client'

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { RefreshCw } from 'lucide-react';
import { refreshFXRates } from '../actions';

export default function FXRefreshButton() {
  const [loading, setLoading] = useState(false);

  const handleRefresh = async () => {
    try {
      setLoading(true);
      const result = await refreshFXRates();
      if (result.success) {
        (window as any)?.bpToast?.show?.('FX rates updated successfully', 'success');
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
    <Button 
      onClick={handleRefresh} 
      disabled={loading}
      size="sm" 
      className="gap-2 h-8 px-3 rounded-lg font-black uppercase tracking-widest text-[9px]"
    >
      <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> 
      {loading ? 'Updating...' : 'Refresh Rates'}
    </Button>
  );
}
