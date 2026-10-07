'use client';

import React, { useEffect, useState } from 'react';
import { getAvailableGateways } from '../actions';
import { Wallet, AlertCircle, Loader2 } from 'lucide-react';

interface GatewayOption {
  id: string;
  display_name: string;
  enabled: boolean;
  fee_percentage: number;
}

interface PaymentMethodSelectorProps {
  selectedGateway: string | null;
  onSelectGateway: (gatewayId: string) => void;
  theme: 'dark' | 'light';
}

export function PaymentMethodSelector({
  selectedGateway,
  onSelectGateway,
  theme,
}: PaymentMethodSelectorProps) {
  const [gateways, setGateways] = useState<GatewayOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchGateways = async () => {
      try {
        setLoading(true);
        setError(null);
        const result = await getAvailableGateways();
        if (result.success) {
          setGateways(result.gateways);
        } else {
          setError(result.error ?? null);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load payment methods');
      } finally {
        setLoading(false);
      }
    };

    fetchGateways();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        <span className="ml-2 text-sm text-gray-600">Loading payment methods...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`p-4 rounded-lg border flex items-start gap-3 ${
        theme === 'dark'
          ? 'bg-red-900/20 border-red-800 text-red-300'
          : 'bg-red-50 border-red-200 text-red-700'
      }`}>
        <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-medium text-sm">Payment methods unavailable</p>
          <p className="text-xs opacity-75 mt-1">{error}</p>
        </div>
      </div>
    );
  }

  if (gateways.length === 0) {
    return (
      <div className={`p-4 rounded-lg border text-center ${
        theme === 'dark'
          ? 'bg-gray-800 border-gray-700 text-gray-400'
          : 'bg-gray-50 border-gray-200 text-gray-600'
      }`}>
        <p className="text-sm">No payment methods available at this time</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className={`text-sm font-medium ${
        theme === 'dark' ? 'text-gray-300' : 'text-gray-700'
      }`}>
        Select payment method
      </p>
      <div className="grid grid-cols-1 gap-2">
        {gateways.map((gateway) => (
          <button
            key={gateway.id}
            onClick={() => onSelectGateway(gateway.id)}
            className={`p-4 rounded-lg border-2 transition-all text-left ${
              selectedGateway === gateway.id
                ? theme === 'dark'
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-blue-600 bg-blue-50'
                : theme === 'dark'
                ? 'border-gray-700 bg-gray-800 hover:border-gray-600'
                : 'border-gray-200 bg-white hover:border-gray-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Wallet className={`w-5 h-5 ${
                  selectedGateway === gateway.id
                    ? theme === 'dark' ? 'text-blue-400' : 'text-blue-600'
                    : theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
                }`} />
                <div>
                  <p className={`font-medium text-sm ${
                    theme === 'dark' ? 'text-white' : 'text-gray-900'
                  }`}>
                    {gateway.display_name}
                  </p>
                  <p className={`text-xs ${
                    theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
                  }`}>
                    Fee: {gateway.fee_percentage}%
                  </p>
                </div>
              </div>
              {selectedGateway === gateway.id && (
                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${
                  theme === 'dark' ? 'bg-blue-500' : 'bg-blue-600'
                }`}>
                  <span className="text-white text-xs">✓</span>
                </div>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
