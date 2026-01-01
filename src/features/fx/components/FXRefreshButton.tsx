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
      className="gap-2 h-10 px-4 rounded-xl font-black uppercase tracking-widest"
    >
      <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> 
      {loading ? 'Updating...' : 'Refresh Rates'}
    </Button>
  );
}
