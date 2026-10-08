'use client';

import { useState } from 'react';
import { updateGatewayFees, updateGatewayLimits, toggleGateway, updateGatewayDepositLimits, updateGatewayDescription } from '../actions';
import { Switch } from '@/components/ui/switch';
import { ClientPortal } from '@/components/ui/client-portal';
import { useModalDismiss } from '@/lib/shared/use-modal-dismiss';

interface GatewayConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  gateway: {
    id: string;
    display_name: string;
    description?: string;
    fee_percentage: number;
    enabled: boolean;
    min_deposit?: number;
    max_deposit?: number;
    limit_currency?: string;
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
  const [success, setSuccess] = useState<string | null>(null);
  const [feePercentage, setFeePercentage] = useState(gateway.fee_percentage);
  const [fixedFeeCents, setFixedFeeCents] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(0);
  const [monthlyLimit, setMonthlyLimit] = useState(0);
  const [minDeposit, setMinDeposit] = useState(gateway.min_deposit || 0.1);
  const [maxDeposit, setMaxDeposit] = useState(gateway.max_deposit || 10000);
  const [limitCurrency, setLimitCurrency] = useState(gateway.limit_currency || 'USD');
  const [isEnabled, setIsEnabled] = useState(gateway.enabled);
  const [description, setDescription] = useState(gateway.description || '');
  const [activeTab, setActiveTab] = useState<'settings' | 'fees' | 'limits' | 'deposit'>('settings');
  const panelRef = useModalDismiss<HTMLDivElement>(isOpen, onClose);

  const handleToggleGateway = async () => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await toggleGateway(gateway.id, !isEnabled);
      if (!result.success) {
        throw new Error(result.error);
      }
      setIsEnabled(!isEnabled);
      setSuccess(`Gateway ${isEnabled ? 'disabled' : 'enabled'}`);
      onUpdate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle gateway');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateDescription = async () => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await updateGatewayDescription(gateway.id, description);
      if (!result.success) {
        throw new Error(result.error);
      }
      setSuccess('Description updated successfully');
      onUpdate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update description');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateFees = async () => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);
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

      setSuccess('Fees updated successfully');
      onUpdate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update fees');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateLimits = async () => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);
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

      setSuccess('Limits updated successfully');
      onUpdate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update limits');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateDepositLimits = async () => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await updateGatewayDepositLimits(
        gateway.id,
        minDeposit,
        maxDeposit,
        limitCurrency
      );

      if (!result.success) {
        throw new Error(result.error);
      }

      setSuccess('Deposit limits updated successfully');
      onUpdate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update deposit limits');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <ClientPortal>
    <div
      className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div ref={panelRef} className="bg-white dark:bg-slate-900 rounded-lg shadow-lg max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-slate-700 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-slate-800 dark:to-slate-700">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">{gateway.display_name}</h2>
            <p className={`text-xs font-medium mt-1 ${isEnabled ? 'text-green-600' : 'text-red-600'}`}>
              {isEnabled ? '✓ Enabled' : '✗ Disabled'}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-2xl font-light"
          >
            ×
          </button>
        </div>

        {/* Alerts */}
        {error && (
          <div className="m-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}
        {success && (
          <div className="m-4 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded text-green-700 dark:text-green-300 text-sm">
            ✓ {success}
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 p-2 gap-1">
          {['settings', 'fees', 'limits', 'deposit'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`flex-1 px-3 py-2 rounded font-medium text-sm transition-all ${
                activeTab === tab
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Settings Tab */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              {/* Enable/Disable Toggle */}
              <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700">
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">Gateway Status</p>
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                    {isEnabled ? 'Users can see this gateway' : 'Hidden from users'}
                  </p>
                </div>
                <Switch
                  checked={isEnabled}
                  onCheckedChange={handleToggleGateway}
                  disabled={isLoading}
                />
              </div>

              {/* Description Field */}
              <div className="space-y-4">
                <div>
                  <label htmlFor="gw-description" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Gateway Description
                  </label>
                  <textarea
                    id="gw-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Enter a description for users (e.g., 'Fast delivery, supports all local banks')"
                    rows={3}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition resize-none"
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    This description will be shown to users when selecting this gateway.
                  </p>
                </div>
                <button
                  onClick={handleUpdateDescription}
                  disabled={isLoading || description === gateway.description}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-2 rounded-lg font-medium transition-colors"
                >
                  {isLoading ? '⏳ Updating...' : '💾 Save Description'}
                </button>
              </div>

              {/* Info Card */}
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <p className="text-sm text-blue-800 dark:text-blue-300">
                  <strong>Quick Stats:</strong>
                  <br />
                  Current Fee: {gateway.fee_percentage}%
                  <br />
                  Status: {isEnabled ? 'Active' : 'Inactive'}
                </p>
              </div>
            </div>
          )}

          {/* Fees Tab */}
          {activeTab === 'fees' && (
            <div className="space-y-4">
              <div>
                <label htmlFor="gw-fee-pct" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Fee Percentage (%)
                </label>
                <input
                  id="gw-fee-pct"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={feePercentage}
                  onChange={(e) => setFeePercentage(parseFloat(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  Current: {gateway.fee_percentage}%
                </p>
              </div>

              <div>
                <label htmlFor="gw-fixed-fee" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Fixed Fee (cents, optional)
                </label>
                <input
                  id="gw-fixed-fee"
                  type="number"
                  min="0"
                  value={fixedFeeCents}
                  onChange={(e) => setFixedFeeCents(parseInt(e.target.value) || 0)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  Leave empty for no fixed fee
                </p>
              </div>

              <button
                onClick={handleUpdateFees}
                disabled={isLoading}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-2 rounded-lg font-medium transition-colors"
              >
                {isLoading ? '⏳ Updating...' : '💾 Update Fees'}
              </button>
            </div>
          )}

          {/* Limits Tab */}
          {activeTab === 'limits' && (
            <div className="space-y-4">
              <div>
                <label htmlFor="gw-daily-limit" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Daily Limit (USD)
                </label>
                <input
                  id="gw-daily-limit"
                  type="number"
                  min="0"
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(parseInt(e.target.value) || 0)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  Leave empty for unlimited
                </p>
              </div>

              <div>
                <label htmlFor="gw-monthly-limit" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Monthly Limit (USD)
                </label>
                <input
                  id="gw-monthly-limit"
                  type="number"
                  min="0"
                  value={monthlyLimit}
                  onChange={(e) => setMonthlyLimit(parseInt(e.target.value) || 0)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  Leave empty for unlimited
                </p>
              </div>

              <button
                onClick={handleUpdateLimits}
                disabled={isLoading}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-2 rounded-lg font-medium transition-colors"
              >
                {isLoading ? '⏳ Updating...' : '💾 Update Limits'}
              </button>
            </div>
          )}

          {/* Deposit Limits Tab */}
          {activeTab === 'deposit' && (
            <div className="space-y-4">
              <div>
                <label htmlFor="gw-limit-currency" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Limit Currency
                </label>
                <select
                  id="gw-limit-currency"
                  value={limitCurrency}
                  onChange={(e) => setLimitCurrency(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                >
                  <option value="USD">USD - US Dollar</option>
                  <option value="NGN">NGN - Nigerian Naira</option>
                  <option value="EUR">EUR - Euro</option>
                  <option value="GBP">GBP - British Pound</option>
                  <option value="TON">TON - Toncoin</option>
                </select>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  The currency in which the min/max limits are defined
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="gw-min-deposit" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Min Deposit
                  </label>
                  <input
                    id="gw-min-deposit"
                    type="number"
                    step="0.01"
                    min="0"
                    value={minDeposit}
                    onChange={(e) => setMinDeposit(parseFloat(e.target.value) || 0)}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  />
                </div>
                <div>
                  <label htmlFor="gw-max-deposit" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Max Deposit
                  </label>
                  <input
                    id="gw-max-deposit"
                    type="number"
                    step="0.01"
                    min="0"
                    value={maxDeposit}
                    onChange={(e) => setMaxDeposit(parseFloat(e.target.value) || 0)}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  />
                </div>
              </div>

              <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  <strong>Note:</strong> These limits will be automatically converted to the user&apos;s selected deposit currency during the payment process.
                </p>
              </div>

              <button
                onClick={handleUpdateDepositLimits}
                disabled={isLoading}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-2 rounded-lg font-medium transition-colors"
              >
                {isLoading ? '⏳ Updating...' : '💾 Update Deposit Limits'}
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-6 border-t border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700 font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
    </ClientPortal>
  );
}
