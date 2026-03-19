'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Zap, Shield, AlertTriangle, CheckCircle, X, Save, Info, Percent, Globe } from 'lucide-react';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { updateGatewaysConfig } from '../actions';

interface GatewayConfig {
  enabled: boolean;
  name: string;
  markup_pct?: number;
  allowed_currencies?: string[];
  config: Record<string, any>;
}

interface GatewaysClientProps {
  initialConfig: Record<string, GatewayConfig>;
}

const AVAILABLE_CURRENCIES = [
  'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'NGN', 'KES', 'GHS', 'UGX', 'TZS', 'CHF', 'JPY', 'CNY', 'INR', 'MXN', 'BRL', 'SGD', 'HKD', 'ZAR', 'PKR', 'BDT', 'RUB', 'TRY', 'EGP', 'MYR', 'IDR'
];

export default function GatewaysClient({ initialConfig }: GatewaysClientProps) {
  const [config, setConfig] = useState(initialConfig);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleToggle = (id: string, enabled: boolean) => {
    setConfig(prev => ({
      ...prev,
      [id]: {
        ...prev[id],
        enabled
      }
    }));
  };

  const handleMarkupChange = (id: string, markup: string) => {
    const value = parseFloat(markup) || 0;
    if (value < 0 || value > 100) return;
    
    setConfig(prev => ({
      ...prev,
      [id]: {
        ...prev[id],
        markup_pct: value
      }
    }));
  };

  const handleCurrencyToggle = (id: string, currency: string) => {
    setConfig(prev => ({
      ...prev,
      [id]: {
        ...prev[id],
        allowed_currencies: (prev[id].allowed_currencies || ['USD', 'EUR', 'GBP', 'AUD', 'CAD']).includes(currency)
          ? (prev[id].allowed_currencies || ['USD', 'EUR', 'GBP', 'AUD', 'CAD']).filter(c => c !== currency)
          : [...(prev[id].allowed_currencies || ['USD', 'EUR', 'GBP', 'AUD', 'CAD']), currency]
      }
    }));
  };

  const handleSave = async () => {
    // Validation: At least one gateway should be enabled if we want to accept payments
    const enabledCount = Object.values(config).filter(g => g.enabled).length;
    
    if (enabledCount === 0) {
      if (!confirm('Warning: No payment gateways are enabled. Users will not be able to add funds. Continue?')) {
        return;
      }
    }

    setLoading(true);
    setError(null);
    try {
      await updateGatewaysConfig(config);
      (window as any)?.bpToast?.show?.('Gateways updated successfully', 'success');
    } catch (e: any) {
      console.error('Save Gateways Error:', e);
      setError(e.message);
      (window as any)?.bpToast?.show?.(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminPageShell 
      title="Payment Gateways" 
      subtitle="Manage payment gateways, processing fees, and supported currencies."
      actions={
        <Button 
          onClick={handleSave} 
          disabled={loading}
          className="h-12 px-8 text-[13px] font-black uppercase tracking-widest gap-3 rounded-xl shadow-lg shadow-blue-600/20"
        >
          {loading ? <div className="h-5 w-5 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <Save size={20} />}
          Save Changes
        </Button>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {Object.entries(config).map(([id, gateway]) => (
          <div key={id} className="border border-white/10 rounded-3xl bg-card/50 overflow-hidden backdrop-blur-sm p-8 space-y-8 transition-all hover:border-blue-500/30 hover:bg-card/80 hover:shadow-xl hover:shadow-blue-500/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-5">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all ${
                  gateway.enabled ? 'bg-blue-600 text-primary-foreground shadow-xl shadow-blue-600/30' : 'bg-muted text-muted-foreground'
                }`}>
                  <Zap size={32} />
                </div>
                <div>
                  <h3 className="text-xl font-black uppercase tracking-tight">{gateway.name}</h3>
                  <div className="flex items-center gap-2.5 mt-0.5">
                    <span className="text-[13px] font-bold text-muted-foreground uppercase tracking-widest">ID: {id}</span>
                    {gateway.enabled ? (
                      <span className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                    ) : (
                      <span className="flex h-2 w-2 rounded-full bg-muted-foreground/30" />
                    )}
                  </div>
                </div>
              </div>
              <Switch 
                checked={gateway.enabled}
                onCheckedChange={(checked) => handleToggle(id, checked)}
                className="scale-125"
              />
            </div>

            <div className="space-y-5">
              {/* Security Configuration */}
              <div className="p-6 rounded-2xl bg-blue-500/5 border border-blue-500/10 flex items-start gap-4">
                <Shield className="w-6 h-6 text-blue-500 mt-0.5 shrink-0" />
                <div className="space-y-2">
                  <p className="text-[13px] font-black uppercase tracking-widest text-blue-500">Security Configuration</p>
                  <p className="text-[16px] font-medium text-muted-foreground leading-relaxed">
                    API keys are managed via environment variables for maximum security. Enable or disable the gateway here to control its visibility in the MiniApp.
                  </p>
                </div>
              </div>

              {/* Markup Percentage Section */}
              <div className="p-6 rounded-2xl bg-purple-500/5 border border-purple-500/10 space-y-4">
                <div className="flex items-center gap-3">
                  <Percent className="w-5 h-5 text-purple-500" />
                  <label className="text-[13px] font-black uppercase tracking-widest text-purple-500">Processing Fee</label>
                </div>
                <div className="relative">
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={gateway.markup_pct ?? 0}
                    onChange={(e) => handleMarkupChange(id, e.target.value)}
                    placeholder="0"
                    disabled={!gateway.enabled}
                    className="h-12 bg-background/50 border-white/5 focus:border-purple-500/30 rounded-xl px-4 text-[14px] font-bold placeholder:text-muted-foreground/40 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-[14px] pointer-events-none">%</span>
                </div>
                <p className="text-[12px] font-bold text-muted-foreground/60 uppercase tracking-widest leading-relaxed">
                  Added to deposit amount. Example: 4% markup on $100 = $104 charged to user
                </p>
              </div>

              {/* Allowed Currencies Section */}
              <div className="p-6 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 space-y-4">
                <div className="flex items-center gap-3">
                  <Globe className="w-5 h-5 text-emerald-500" />
                  <label className="text-[13px] font-black uppercase tracking-widest text-emerald-500">Allowed Currencies</label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {AVAILABLE_CURRENCIES.map(currency => (
                    <button
                      key={currency}
                      onClick={() => handleCurrencyToggle(id, currency)}
                      disabled={!gateway.enabled}
                      className={`py-2.5 px-3 rounded-lg text-[11px] font-bold uppercase tracking-widest transition-all border ${
                        (gateway.allowed_currencies || ['USD', 'EUR', 'GBP', 'AUD', 'CAD']).includes(currency)
                          ? 'bg-emerald-500/30 border-emerald-500/50 text-emerald-100'
                          : 'bg-background/50 border-white/5 text-muted-foreground hover:border-white/10'
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      {currency}
                    </button>
                  ))}
                </div>
                <p className="text-[12px] font-bold text-muted-foreground/60 uppercase tracking-widest leading-relaxed">
                  Selected currencies: {((gateway.allowed_currencies || ['USD', 'EUR', 'GBP', 'AUD', 'CAD']).sort().join(', '))}
                </p>
              </div>

              {/* Status Indicators */}
              {gateway.enabled && (
                <div className="p-6 rounded-2xl bg-green-500/5 border border-green-500/10 flex items-center gap-4">
                  <CheckCircle className="w-6 h-6 text-green-500 shrink-0" />
                  <div className="space-y-1">
                    <p className="text-[13px] font-black uppercase tracking-widest text-green-500">Active & Ready</p>
                    <p className="text-[12px] font-bold text-muted-foreground uppercase tracking-widest opacity-80">Accepting live payments in {((gateway.allowed_currencies || ['USD', 'EUR', 'GBP', 'AUD', 'CAD']).length)} currencies</p>
                  </div>
                </div>
              )}

              {!gateway.enabled && (
                <div className="p-6 rounded-2xl bg-amber-500/5 border border-amber-500/10 flex items-center gap-4">
                  <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0" />
                  <div className="space-y-1">
                    <p className="text-[13px] font-black uppercase tracking-widest text-amber-500">Currently Disabled</p>
                    <p className="text-[12px] font-bold text-muted-foreground uppercase tracking-widest opacity-80">Gateway hidden from users</p>
                  </div>
                </div>
              )}

              {id === 'heleket' && gateway.enabled && (
                <div className="p-5 rounded-2xl bg-white/5 border border-white/10 flex items-start gap-4">
                  <Info className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
                  <p className="text-[15px] font-medium text-muted-foreground leading-relaxed">
                    Heleket requires <code className="text-blue-400 font-bold">HELEKET_API_KEY</code> and <code className="text-blue-400 font-bold">HELEKET_MERCHANT_ID</code> to be set in your server environment.
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}

        {Object.keys(config).length === 0 && (
          <div className="col-span-full py-32 text-center border-2 border-dashed border-white/10 rounded-3xl bg-muted/20">
            <Zap size={56} className="mx-auto mb-6 text-muted-foreground/20" />
            <p className="text-[15px] font-black uppercase tracking-widest text-muted-foreground">No gateways configured in settings</p>
          </div>
        )}
      </div>
    </AdminPageShell>
  );
}
