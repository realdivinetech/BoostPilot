'use client';

import { useState } from 'react';
import { updateGatewayFees, updateGatewayLimits } from '../actions';

interface GatewayConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  gateway: {
    id: string;
    display_name: string;
    fee_percentage: number;
    enabled: boolean;
  };
  onUpdate?: () => void;
}

export default function GatewayConfigModal({
  isOpen,
  onClose,
  gateway,
  onUpdate,
}: GatewayConfigModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feePercentage, setFeePercentage] = useState(gateway.fee_percentage);
  const [fixedFeeCents, setFixedFeeCents] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(0);
  const [monthlyLimit, setMonthlyLimit] = useState(0);
  const [activeTab, setActiveTab] = useState<'fees' | 'limits'>('fees');

  const handleUpdateFees = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await updateGatewayFees(
        gateway.id,
        feePercentage,
        fixedFeeCents > 0 ? fixedFeeCents : undefined,
        `Fees updated via admin panel`
      );

      if (!result.success) {
        throw new Error(result.error);
      }

      onUpdate?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update fees');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateLimits = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await updateGatewayLimits(
        gateway.id,
        {
          dailyLimitCents: dailyLimit > 0 ? dailyLimit * 100 : undefined,
          monthlyLimitCents: monthlyLimit > 0 ? monthlyLimit * 100 : undefined,
        }
      );

      if (!result.success) {
        throw new Error(result.error);
      }

      onUpdate?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update limits');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center">
      <div className="bg-white rounded-lg shadow-lg max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold">{gateway.display_name}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        {/* Tab Buttons */}
        <div className="flex border-b bg-gray-50 p-4 gap-2">
          <button
            onClick={() => setActiveTab('fees')}
            className={`px-4 py-2 rounded font-medium text-sm transition-colors ${
              activeTab === 'fees'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-700 border hover:bg-gray-100'
            }`}
          >
            Fees
          </button>
          <button
            onClick={() => setActiveTab('limits')}
            className={`px-4 py-2 rounded font-medium text-sm transition-colors ${
              activeTab === 'limits'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-700 border hover:bg-gray-100'
            }`}
          >
            Limits
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
              {error}
            </div>
          )}

          {activeTab === 'fees' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Fee Percentage (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={feePercentage}
                  onChange={(e) => setFeePercentage(parseFloat(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Current: {gateway.fee_percentage}%
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Fixed Fee (cents, optional)
                </label>
                <input
                  type="number"
                  min="0"
                  value={fixedFeeCents}
                  onChange={(e) => setFixedFeeCents(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Leave empty for no fixed fee
                </p>
              </div>

              <button
                onClick={handleUpdateFees}
                disabled={isLoading}
                className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 font-medium transition-colors"
              >
                {isLoading ? 'Updating...' : 'Update Fees'}
              </button>
            </div>
          )}

          {activeTab === 'limits' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Daily Limit (USD)
                </label>
                <input
                  type="number"
                  min="0"
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Leave empty for unlimited
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Monthly Limit (USD)
                </label>
                <input
                  type="number"
                  min="0"
                  value={monthlyLimit}
                  onChange={(e) => setMonthlyLimit(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Leave empty for unlimited
                </p>
              </div>

              <button
                onClick={handleUpdateLimits}
                disabled={isLoading}
                className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 font-medium transition-colors"
              >
                {isLoading ? 'Updating...' : 'Update Limits'}
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-6 border-t bg-gray-50">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
