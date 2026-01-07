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
          className="h-12 px-8 text-[13px] font-black uppercase tracking-widest gap-3 rounded-xl shadow-lg shadow-blue-600/20"
        >
          {loading ? <div className="h-5 w-5 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <Save size={20} />}
          Save Changes
        </Button>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {Object.entries(config).map(([id, gateway]) => (
          <div key={id} className="border border-white/5 rounded-3xl bg-card/50 overflow-hidden backdrop-blur-sm p-8 space-y-8 transition-all hover:border-white/10 hover:bg-card/80">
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
              <div className="p-6 rounded-2xl bg-blue-500/5 border border-blue-500/10 flex items-start gap-4">
                <Shield className="w-6 h-6 text-blue-500 mt-0.5" />
                <div className="space-y-2">
                  <p className="text-[13px] font-black uppercase tracking-widest text-blue-500">Security Configuration</p>
                  <p className="text-[16px] font-medium text-muted-foreground leading-relaxed">
                    API keys are managed via environment variables for maximum security. Enable or disable the gateway here to control its visibility in the MiniApp.
                  </p>
                </div>
              </div>

              {gateway.enabled && (
                <div className="p-6 rounded-2xl bg-green-500/5 border border-green-500/10 flex items-center gap-4">
                  <CheckCircle className="w-6 h-6 text-green-500" />
                  <div className="space-y-1">
                    <p className="text-[13px] font-black uppercase tracking-widest text-green-500">Active & Ready</p>
                    <p className="text-[12px] font-bold text-muted-foreground uppercase tracking-widest opacity-80">Accepting live payments</p>
                  </div>
                </div>
              )}

              {!gateway.enabled && (
                <div className="p-6 rounded-2xl bg-amber-500/5 border border-amber-500/10 flex items-center gap-4">
                  <AlertTriangle className="w-6 h-6 text-amber-500" />
                  <div className="space-y-1">
                    <p className="text-[13px] font-black uppercase tracking-widest text-amber-500">Currently Disabled</p>
                    <p className="text-[12px] font-bold text-muted-foreground uppercase tracking-widest opacity-80">Gateway hidden from users</p>
                  </div>
                </div>
              )}

              {id === 'heleket' && gateway.enabled && (
                <div className="p-5 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-4">
                  <Info className="w-5 h-5 text-muted-foreground" />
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
