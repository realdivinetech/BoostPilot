'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Zap, Shield, AlertTriangle, CheckCircle, X, Save, Info } from 'lucide-react';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { updateGatewaysConfig } from '../actions';

interface GatewayConfig {
  enabled: boolean;
  name: string;
  config: Record<string, any>;
}

interface GatewaysClientProps {
  initialConfig: Record<string, GatewayConfig>;
}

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
      subtitle="Manage your crypto and fiat payment gateways."
      actions={
        <Button 
          onClick={handleSave} 
          disabled={loading}
          className="h-8 px-4 text-[9px] font-black uppercase tracking-widest gap-2"
        >
          {loading ? <div className="h-3 w-3 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <Save size={14} />}
          Save Changes
        </Button>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {Object.entries(config).map(([id, gateway]) => (
          <div key={id} className="border border-white/5 rounded-2xl bg-card/50 overflow-hidden backdrop-blur-sm p-6 space-y-6 transition-all hover:border-white/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                  gateway.enabled ? 'bg-blue-600 text-primary-foreground shadow-lg shadow-blue-600/20' : 'bg-muted text-muted-foreground'
                }`}>
                  <Zap size={24} />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-tight">{gateway.name}</h3>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">ID: {id}</span>
                    {gateway.enabled ? (
                      <span className="flex h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                    ) : (
                      <span className="flex h-1.5 w-1.5 rounded-full bg-muted-foreground/30" />
                    )}
                  </div>
                </div>
              </div>
              <Switch 
                checked={gateway.enabled}
                onCheckedChange={(checked) => handleToggle(id, checked)}
              />
            </div>

            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/10 flex items-start gap-3">
                <Shield className="w-4 h-4 text-blue-500 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-widest text-blue-500">Security Configuration</p>
                  <p className="text-[9px] font-medium text-muted-foreground leading-relaxed">
                    API keys are managed via environment variables for maximum security. Enable or disable the gateway here to control its visibility in the MiniApp.
                  </p>
                </div>
              </div>

              {gateway.enabled && (
                <div className="p-4 rounded-xl bg-green-500/5 border border-green-500/10 flex items-center gap-3">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <div className="space-y-0.5">
                    <p className="text-[10px] font-black uppercase tracking-widest text-green-500">Active & Ready</p>
                    <p className="text-[8px] font-medium text-muted-foreground uppercase tracking-wider">Accepting live payments</p>
                  </div>
                </div>
              )}

              {!gateway.enabled && (
                <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/10 flex items-center gap-3">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <div className="space-y-0.5">
                    <p className="text-[10px] font-black uppercase tracking-widest text-amber-500">Currently Disabled</p>
                    <p className="text-[8px] font-medium text-muted-foreground uppercase tracking-wider">Gateway hidden from users</p>
                  </div>
                </div>
              )}

              {id === 'heleket' && gateway.enabled && (
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center gap-3">
                  <Info className="w-3.5 h-3.5 text-muted-foreground" />
                  <p className="text-[9px] font-medium text-muted-foreground leading-relaxed">
                    Heleket requires <code className="text-blue-400">HELEKET_API_KEY</code> and <code className="text-blue-400">HELEKET_MERCHANT_ID</code> (for payments) to be set in your server environment.
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}

        {Object.keys(config).length === 0 && (
          <div className="col-span-full py-20 text-center border border-dashed border-white/10 rounded-2xl">
            <Zap size={32} className="mx-auto mb-4 text-muted-foreground/20" />
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">No gateways configured in settings</p>
          </div>
        )}
      </div>
    </AdminPageShell>
  );
}
