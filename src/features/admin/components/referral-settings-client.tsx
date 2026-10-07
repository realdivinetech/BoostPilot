'use client';

import { useState } from 'react';
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { updateReferralConfig } from '../actions';
import { cn, toast } from "@/lib/shared/utils";
import { Save, Users, Percent, Wallet } from "lucide-react";
import Image from "next/image";

interface ReferralConfig {
  commission_pct: number;
  bonus_type: 'percentage' | 'fixed';
  bonus_value: number;
  min_order_for_bonus: number;
}

interface LeaderboardEntry {
  user_id: string;
  username: string;
  first_name: string;
  photo_url: string;
  referral_count: number;
}

export default function ReferralSettingsClient({ 
  initialConfig, 
  leaderboard 
}: { 
  initialConfig: ReferralConfig;
  leaderboard: LeaderboardEntry[];
}) {
  const [config, setConfig] = useState<ReferralConfig>(initialConfig);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateReferralConfig(config);
      toast.success("Referral configuration updated successfully");
    } catch (error: any) {
      toast.error(error.message || "Failed to update configuration");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-8 border-none bg-muted/30 shadow-none rounded-3xl">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center">
              <Percent className="w-6 h-6 text-blue-500" />
            </div>
            <div>
              <h2 className="text-lg font-black uppercase tracking-tight">Display Settings</h2>
              <p className="text-[12px] font-bold text-muted-foreground uppercase tracking-widest">How the program looks to users</p>
            </div>
          </div>
          
          <div className="space-y-6">
            <div className="space-y-2.5">
              <Label htmlFor="ref-commission-pct" className="text-[12px] font-black uppercase tracking-widest text-muted-foreground ml-1">Commission Display (%)</Label>
              <div className="relative">
                <Input
                  id="ref-commission-pct"
                  type="number"
                  value={config.commission_pct}
                  onChange={(e) => setConfig({ ...config, commission_pct: parseFloat(e.target.value) })}
                  className="h-14 bg-background/50 border-white/10 rounded-2xl px-5 text-[16px] font-bold focus:ring-2 focus:ring-blue-500/50 transition-all outline-none"
                />
                <span className="absolute right-5 top-1/2 -translate-y-1/2 text-muted-foreground font-black">%</span>
              </div>
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest ml-1">This value is shown in the Mini-App UI (e.g. &quot;Earn 10% Commission&quot;)</p>
            </div>
          </div>
        </Card>

        <Card className="p-8 border-none bg-muted/30 shadow-none rounded-3xl">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
              <Wallet className="w-6 h-6 text-green-500" />
            </div>
            <div>
              <h2 className="text-lg font-black uppercase tracking-tight">Reward Logic</h2>
              <p className="text-[12px] font-bold text-muted-foreground uppercase tracking-widest">How bonuses are calculated</p>
            </div>
          </div>

          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <Label htmlFor="ref-bonus-type" className="text-[12px] font-black uppercase tracking-widest text-muted-foreground ml-1">Bonus Type</Label>
                <Select 
                  value={config.bonus_type} 
                  onValueChange={(v: 'percentage' | 'fixed') => setConfig({ ...config, bonus_type: v })}
                >
                  <SelectTrigger id="ref-bonus-type" className="h-14 bg-background/50 border-white/10 rounded-2xl px-5 text-[15px] font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-white/10 bg-background/95 backdrop-blur-xl">
                    <SelectItem value="percentage" className="font-bold uppercase text-[12px] tracking-widest py-3">Percentage</SelectItem>
                    <SelectItem value="fixed" className="font-bold uppercase text-[12px] tracking-widest py-3">Fixed Amount</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2.5">
                <Label htmlFor="ref-bonus-value" className="text-[12px] font-black uppercase tracking-widest text-muted-foreground ml-1">Bonus Value</Label>
                <div className="relative">
                  <Input
                    id="ref-bonus-value"
                    type="number"
                    value={config.bonus_value}
                    onChange={(e) => setConfig({ ...config, bonus_value: parseFloat(e.target.value) })}
                    className="h-14 bg-background/50 border-white/10 rounded-2xl px-5 text-[16px] font-bold focus:ring-2 focus:ring-blue-500/50 transition-all outline-none"
                  />
                  <span className="absolute right-5 top-1/2 -translate-y-1/2 text-muted-foreground font-black">
                    {config.bonus_type === 'percentage' ? '%' : 'USD'}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <Label htmlFor="ref-min-order" className="text-[12px] font-black uppercase tracking-widest text-muted-foreground ml-1">Min. Order for Bonus (USD)</Label>
              <div className="relative">
                <Input
                  id="ref-min-order"
                  type="number"
                  value={config.min_order_for_bonus}
                  onChange={(e) => setConfig({ ...config, min_order_for_bonus: parseFloat(e.target.value) })}
                  className="h-14 bg-background/50 border-white/10 rounded-2xl px-5 text-[16px] font-bold focus:ring-2 focus:ring-blue-500/50 transition-all outline-none"
                />
                <span className="absolute right-5 top-1/2 -translate-y-1/2 text-muted-foreground font-black">USD</span>
              </div>
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Referral bonus will only be granted if the order amount exceeds this value</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="flex justify-end pt-4">
        <Button 
          onClick={handleSave} 
          disabled={isSaving}
          className="h-14 px-10 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-widest shadow-xl shadow-blue-600/20 transition-all active:scale-95 flex items-center gap-3"
        >
          {isSaving ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <Save className="w-5 h-5" />
          )}
          Save Configuration
        </Button>
      </div>

      <Card className="p-8 border-none bg-blue-500/5 shadow-none rounded-3xl">
        <div className="flex items-start gap-5">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6 text-blue-500" />
          </div>
          <div>
            <h2 className="text-lg font-black uppercase tracking-tight text-blue-600 dark:text-blue-400">How it works</h2>
            <p className="text-[13px] font-medium text-muted-foreground mt-2 leading-relaxed">
              When a user makes a purchase, the system checks if they were referred by someone. 
              If so, and if the order meets the <span className="text-foreground font-bold">minimum amount</span>, the referrer receives a bonus.
              <br /><br />
              If you set <span className="text-foreground font-bold">Percentage</span>, the referrer gets {config.bonus_value}% of the order value.
              If you set <span className="text-foreground font-bold">Fixed Amount</span>, the referrer gets a flat {config.bonus_value} USD.
            </p>
          </div>
        </div>
      </Card>

      <Card className="p-8 border-none bg-muted/30 shadow-none rounded-3xl mt-6">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center">
            <Users className="w-6 h-6 text-amber-500" />
          </div>
          <div>
            <h2 className="text-lg font-black uppercase tracking-tight">Referral Leaderboard</h2>
            <p className="text-[12px] font-bold text-muted-foreground uppercase tracking-widest">Top referrers by count</p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/5 bg-background/50">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5">
                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-muted-foreground">Rank</th>
                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-muted-foreground">User</th>
                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-muted-foreground">Referrals</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {leaderboard.length > 0 ? (
                leaderboard.map((entry, index) => (
                  <tr key={entry.user_id} className="hover:bg-white/5 transition-colors group">
                    <td className="px-6 py-4">
                      <span className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center text-[13px] font-black",
                        index === 0 ? "bg-amber-500 text-black" : 
                        index === 1 ? "bg-slate-300 text-black" : 
                        index === 2 ? "bg-amber-700 text-white" : "bg-muted text-muted-foreground"
                      )}>
                        {index + 1}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {entry.photo_url ? (
                          <Image src={entry.photo_url} width={32} height={32} className="rounded-full bg-muted" alt="" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-[10px] font-black text-blue-600 dark:text-blue-400">
                            {(entry.first_name || entry.username || '?').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="text-[14px] font-bold leading-none">{entry.first_name || entry.username || 'Unknown'}</p>
                          {entry.username && <p className="text-[11px] font-medium text-muted-foreground mt-1">@{entry.username}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span className="text-[16px] font-black text-foreground">{Number(entry.referral_count || 0).toLocaleString()}</span>
                        <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">users</span>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="px-6 py-12 text-center text-muted-foreground font-medium italic">
                    No referral data available yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}