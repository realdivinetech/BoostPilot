'use client';

import React, { useState, useEffect } from 'react';
import { RefreshCcw, ExternalLink, ShieldCheck, Globe, Hash, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { checkDepositStatus } from '../actions';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

interface DepositsClientProps {
  initialTransactions: any[];
}

export default function DepositsClient({ initialTransactions }: DepositsClientProps) {
  const [transactions, setTransactions] = useState(initialTransactions);
  const [loading, setLoading] = useState<string | null>(null);
  const router = useRouter();
  const [supabase, setSupabase] = useState<any>(null);

  useEffect(() => {
    async function initSupabase() {
      const client = await createClient();
      setSupabase(client);
    }
    initSupabase();
  }, []);

  useEffect(() => {
    setTransactions(initialTransactions);
  }, [initialTransactions]);

  useEffect(() => {
    if (!supabase) return;

    const channel = supabase
      .channel('admin-deposits')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions',
          filter: 'type=eq.add_fund'
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setTransactions(prev => [payload.new, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setTransactions(prev => prev.map(t => t.id === payload.new.id ? { ...t, ...payload.new } : t));
          } else if (payload.eventType === 'DELETE') {
            setTransactions(prev => prev.filter(t => t.id === payload.old.id));
          }
          router.refresh();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, router]);

  const handleSync = async (id: string) => {
    setLoading(id);
    try {
      const res = await checkDepositStatus(id);
      alert(res.message);
      router.refresh();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="border rounded-2xl bg-card overflow-hidden shadow-xl shadow-blue-500/5">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-16 px-6">Reference</TableHead>
              <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-16 px-6">Gateway Info</TableHead>
              <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-16 px-6">User Details</TableHead>
              <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-16 px-6">User Stats</TableHead>
              <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-16 px-6">Amount</TableHead>
              <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-16 px-6">Blockchain Details</TableHead>
              <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-16 px-6">Status</TableHead>
              <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-16 px-6">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions?.map((t) => (
              <TableRow key={t.id} className="group hover:bg-blue-500/[0.02] transition-colors">
                <TableCell className="px-6 py-4">
                  <div className="flex flex-col gap-1">
                    <span className="font-mono text-[12px] font-black text-muted-foreground">{t.reference || t.id.slice(0, 8)}</span>
                    <span className="text-[10px] text-muted-foreground/40">{new Date(t.created_at).toLocaleString()}</span>
                  </div>
                </TableCell>
                <TableCell className="px-6 py-4">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px] font-black uppercase tracking-widest bg-blue-500/5 text-blue-600 border-blue-500/20">
                        {(t.metadata as any)?.gateway || 'Manual'}
                      </Badge>
                      {(t.metadata as any)?.heleket_status && (
                        <span className="text-[9px] font-bold text-muted-foreground uppercase bg-muted px-1.5 py-0.5 rounded">
                          {(t.metadata as any).heleket_status}
                        </span>
                      )}
                    </div>
                    {(t.metadata as any)?.invoice_id && (
                      <span className="text-[10px] font-mono text-muted-foreground/60 truncate max-w-[120px]">
                        ID: {(t.metadata as any).invoice_id}
                      </span>
                    )}
                    {(t.metadata as any)?.payer_currency && (
                      <span className="text-[9px] font-bold text-muted-foreground/40 uppercase">
                        Paid: {(t.metadata as any).payer_amount} {(t.metadata as any).payer_currency}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="px-6 py-4">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-[14px]">
                        @{Array.isArray(t.users) ? t.users[0]?.username : t.users?.username || 'Unknown'}
                      </span>
                      {((Array.isArray(t.users) ? t.users[0] : t.users)?.loyalty_tier) && (
                        <Badge variant="outline" className="text-[9px] font-black uppercase px-1.5 py-0 bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
                          {(Array.isArray(t.users) ? t.users[0] : t.users).loyalty_tier}
                        </Badge>
                      )}
                    </div>
                    <span className="text-[11px] text-muted-foreground font-medium">
                      {(Array.isArray(t.users) ? t.users[0] : t.users)?.first_name} {(Array.isArray(t.users) ? t.users[0] : t.users)?.last_name}
                    </span>
                    <span className="text-[10px] text-muted-foreground/40 font-mono">
                      ID: {(Array.isArray(t.users) ? t.users[0] : t.users)?.telegram_id || 'N/A'}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="px-6 py-4">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5">
                      <Wallet className="w-3 h-3 text-muted-foreground/40" />
                      <span className="text-[12px] font-black text-foreground">
                        ${(Array.isArray(t.users) ? t.users[0] : t.users)?.balance?.toFixed(2) || '0.00'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <RefreshCcw className="w-3 h-3 text-muted-foreground/40" />
                      <span className="text-[10px] font-bold text-muted-foreground/60">
                        Total Spent: ${(Array.isArray(t.users) ? t.users[0] : t.users)?.total_spent_usd?.toFixed(2) || '0.00'}
                      </span>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="px-6 py-4">
                  <div className="flex flex-col">
                    <span className="font-black text-[16px] text-blue-600 dark:text-blue-400">
                      {t.currency} {Number(t.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    {(t.metadata as any)?.payment_amount_usd !== undefined && (
                      <span className="text-[10px] font-bold text-green-600 dark:text-green-400 uppercase">
                        ~ ${Number((t.metadata as any).payment_amount_usd).toFixed(2)} USD
                      </span>
                    )}
                    {t.currency === 'USD' && (t.metadata as any)?.amount_user_currency && (t.metadata as any)?.user_currency !== 'USD' && (
                      <span className="text-[10px] font-bold text-muted-foreground/60 uppercase">
                        ({(t.metadata as any).amount_user_currency?.toFixed(2)} {(t.metadata as any).user_currency})
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="px-6 py-4">
                  <div className="flex flex-col gap-1">
                    {(t.metadata as any)?.network && (
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground">
                        <Globe className="w-3 h-3 text-blue-500" />
                        <span className="uppercase">{(t.metadata as any).network}</span>
                      </div>
                    )}
                    {(t.metadata as any)?.txid && (
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground">
                        <Hash className="w-3 h-3 text-blue-500" />
                        <span className="font-mono truncate max-w-[100px]">{(t.metadata as any).txid}</span>
                        <a href={`https://tronscan.org/#/transaction/${(t.metadata as any).txid}`} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="w-2.5 h-2.5 hover:text-blue-600" />
                        </a>
                      </div>
                    )}
                    {(t.metadata as any)?.address && (
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground">
                        <Wallet className="w-3 h-3 text-blue-500" />
                        <span className="font-mono truncate max-w-[100px]">{(t.metadata as any).address}</span>
                      </div>
                    )}
                    {!(t.metadata as any)?.txid && !(t.metadata as any)?.address && (
                      <span className="text-[10px] text-muted-foreground/20 italic">No blockchain data</span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="px-6 py-4">
                  <Badge 
                    variant={t.status === 'success' ? 'default' : t.status === 'pending' ? 'secondary' : 'destructive'} 
                    className="uppercase text-[10px] font-black px-2 py-0.5 rounded-lg tracking-widest"
                  >
                    {t.status}
                  </Badge>
                </TableCell>
                <TableCell className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    {t.status === 'pending' && (t.metadata as any)?.gateway === 'heleket' && (
                      <button
                        onClick={() => handleSync(t.id)}
                        disabled={loading === t.id}
                        className="p-2 rounded-xl bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 transition-all disabled:opacity-50"
                        title="Sync with Gateway"
                      >
                        <RefreshCcw className={`w-4 h-4 ${loading === t.id ? 'animate-spin' : ''}`} />
                      </button>
                    )}
                    {(t.metadata as any)?.payment_url && (
                      <a 
                        href={(t.metadata as any).payment_url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="p-2 rounded-xl bg-muted text-muted-foreground hover:bg-muted/80 transition-all"
                        title="View Payment Page"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {(!transactions || transactions.length === 0) && (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-24 text-muted-foreground text-[14px] font-black uppercase tracking-widest">
                  No deposits found
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
