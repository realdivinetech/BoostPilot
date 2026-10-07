export const dynamic = 'force-dynamic';

import { Server, ArrowUpRight, Megaphone, Ticket as TicketIcon } from 'lucide-react';
import _Sparkline from '@/features/admin/components/sparkline';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { getAdminContext, canAccess } from '@/lib/auth';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { Price } from '@/features/admin/components/Price';

export default async function Home() {
  const { role, user } = await getAdminContext();
  
  if (!user || !role) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background px-4 bp-fade-in">
        <div className="w-full max-w-md rounded-lg border bg-card p-8 shadow-lg text-center space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold">Access Denied</h1>
            <p className="text-sm text-muted-foreground">
              {user 
                ? `The account ${user.email} does not have admin privileges.` 
                : "You must be signed in to access this area."}
            </p>
          </div>
          
          <div className="flex flex-col gap-3">
            <Link href="/login" className="w-full px-4 py-2.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium">
              {user ? "Sign in with different account" : "Sign In"}
            </Link>
            
            {user && (
              <form action="/auth/signout" method="post">
                <button type="submit" className="w-full px-4 py-2.5 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors text-sm font-medium">
                  Sign Out
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Use admin client for dashboard data to ensure accuracy regardless of RLS
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  
  // Fetch more targeted data for the dashboard to ensure accuracy within limits
  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

  // Two of the queries below pull an entire table into Node only to reduce it to one
  // number (every user's balance; every successful deposit ever). Prefer the SQL
  // aggregate when DRAFT_D11 has been deployed, and skip those two pulls entirely.
  // If the RPC is missing or errors we fall back to the original queries, so this is
  // a no-op until the migration lands.
  let aggregates: { total_users_balance_usd?: number; lifetime_deposits_usd?: number } | null = null;
  try {
    const aggRes = await adminSupabase.rpc('admin_dashboard_aggregates');
    if (aggRes.error) throw new Error(aggRes.error.message);
    aggregates = (aggRes.data ?? null) as { total_users_balance_usd?: number; lifetime_deposits_usd?: number } | null;
  } catch (e) {
    console.warn('[Admin] admin_dashboard_aggregates unavailable, using full-table sums:', (e as Error)?.message ?? e);
  }

  const skipped = Promise.resolve({ data: null, error: null });

  const [
     usersRes,
     ordersRes,
     chargesRes,
     depositsRes,
     usersDataRes,
     fxRatesRes,
     gmvStatsRes,
     ticketsCountRes,
     allProvidersRes,
     lifetimeDepositsRes
   ] = await Promise.all([
     adminSupabase.from('users').select('*', { count: 'exact', head: true }),
     adminSupabase.from('orders').select('*', { count: 'exact', head: true }),
     adminSupabase.from('orders')
       .select('charge_usd, charge, cost, currency, created_at, status')
       .not('status', 'in', '("cancelled","failed","refunded")')
       .gte('created_at', fourteenDaysAgo.toISOString())
       .order('created_at', { ascending: false })
       .limit(10000),
     adminSupabase.from('transactions')
      .select('amount, currency, created_at, status, metadata')
      .eq('type', 'add_fund')
       .eq('status', 'success')
       .gte('created_at', fourteenDaysAgo.toISOString())
       .order('created_at', { ascending: false })
       .limit(10000),
     aggregates ? skipped : adminSupabase.from('users').select('balance, currency'),
     adminSupabase.from('fx_rates').select('*'),
     adminSupabase.from('gmv_stats').select('total_gmv').single(),
     adminSupabase.from('tickets').select('*', { count: 'exact', head: true }).eq('status', 'open'),
     adminSupabase.from('providers').select('balance, balance_currency'),
     aggregates ? skipped : adminSupabase.from('transactions').select('amount, currency, metadata').eq('type', 'add_fund').eq('status', 'success')
   ]);
 
   if (usersRes.error || ordersRes.error || chargesRes.error || depositsRes.error || usersDataRes.error || gmvStatsRes.error || ticketsCountRes.error || allProvidersRes.error) {
     console.error('[Admin] Database query failed:', {
       usersError: usersRes.error?.message,
       ordersError: ordersRes.error?.message,
       chargesError: chargesRes.error?.message,
       depositsError: depositsRes.error?.message,
       usersDataError: usersDataRes.error?.message,
       gmvStatsError: gmvStatsRes.error?.message,
       ticketsError: ticketsCountRes.error?.message,
       providersError: allProvidersRes.error?.message
     });
   }
 
   let usersCount = usersRes.count ?? 0;
   let ordersCount = ordersRes.count ?? 0;
   let openTicketsCount = ticketsCountRes.count ?? 0;
   
   // Helper function to safely get FX rate and spread
   const getEffectiveRate = (currency: string, rates: any[]): number => {
     if (currency === 'USD') return 1;
     const rateData = (rates || []).find((r: any) => r.target_currency === currency);
     if (!rateData || typeof rateData.rate !== 'number' || rateData.rate <= 0) return 1;
     const spread = Number(rateData.spread_pct || 0) / 100;
     return rateData.rate * (1 + spread);
   };
   
   const totalUsersBalanceUsd = aggregates?.total_users_balance_usd ?? (usersDataRes.data || []).reduce((sum, u) => {
    return sum + Number(u.balance || 0);
  }, 0);
   let fxRates = fxRatesRes.data || [];
   let finalDeposits = depositsRes.data || [];
   let finalCharges = chargesRes.data || [];
   let totalGmv = Number(gmvStatsRes.data?.total_gmv || 0);

  const _gmv = (finalCharges || []).reduce((sum, t) => {
    const chargeUsd = (t as any).charge_usd;
    if (chargeUsd !== undefined && chargeUsd !== null && Number(chargeUsd) !== 0) {
      return sum + Number(chargeUsd || 0);
    }
    // Fallback: use local charge + fxRates to convert to USD
    const localCharge = Number((t as any).charge || 0);
    const currency = (t as any).currency || 'USD';
    if (!localCharge) return sum;
    if (currency === 'USD') return sum + localCharge;
    const effectiveRate = getEffectiveRate(currency, fxRates);
    return sum + (localCharge / effectiveRate);
  }, 0);

  // Calculate Profit (for the loaded charges)
  const periodProfit = (finalCharges || []).reduce((sum, t) => {
    let chargeUsd = Number(t.charge_usd || 0);
    
    // Fallback if charge_usd is missing
    if (chargeUsd === 0) {
      const localCharge = Number(t.charge || 0);
      const currency = t.currency || 'USD';
      if (localCharge > 0) {
        if (currency === 'USD') {
          chargeUsd = localCharge;
        } else {
          const effectiveRate = getEffectiveRate(currency, fxRates);
          chargeUsd = localCharge / effectiveRate;
        }
      }
    }
    
    const costUsd = Number(t.cost || 0);
    return sum + (chargeUsd - costUsd);
  }, 0);
  
  // Calculate Total Provider Balance
  const totalProviderBalance = (allProvidersRes.data || []).reduce((sum, p) => {
    const balance = Number(p.balance || 0);
    if (p.balance_currency === 'USD' || !p.balance_currency) return sum + balance;
    const effectiveRate = getEffectiveRate(p.balance_currency, fxRates);
    return sum + (balance / effectiveRate);
  }, 0);
  
   const totalDepositsLifetime = aggregates?.lifetime_deposits_usd ?? (lifetimeDepositsRes.data || []).reduce((sum, tx) => {
    // Prefer metadata.payment_amount_usd if it exists (canonical USD)
    const metaAmountUsd = (tx.metadata as any)?.payment_amount_usd;
    if (metaAmountUsd !== undefined && metaAmountUsd !== null) {
      return sum + Number(metaAmountUsd);
    }

    const amount = Number(tx.amount || 0);
    if (tx.currency === 'USD' || !tx.currency) return sum + amount;
    const effectiveRate = getEffectiveRate(tx.currency, fxRates);
    return sum + (amount / effectiveRate);
  }, 0);

  function lastNDays(n: number) {
    const days: Date[] = [];
    const now = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      d.setHours(0, 0, 0, 0);
      days.push(d);
    }
    return days;
  }

  function seriesByDay(items: any[], n = 14, isOrders = false) {
    const days = lastNDays(n);
    return days.map((day) => {
      const next = new Date(day);
      next.setDate(day.getDate() + 1);
      const total = (items || []).reduce((sum, it) => {
        const ts = new Date(it.created_at);
        if (ts >= day && ts < next) {
          if (isOrders) {
            const chargeUsd = it.charge_usd;
            if (chargeUsd !== undefined && chargeUsd !== null && Number(chargeUsd) !== 0) return sum + Number(chargeUsd || 0);
            const localCharge = Number(it.charge || 0);
            const currency = it.currency || 'USD';
            if (!localCharge) return sum;
            if (currency === 'USD') return sum + localCharge;
            const effectiveRate = getEffectiveRate(currency, fxRates);
            return sum + (localCharge / effectiveRate);
          }
          
          // For deposits
          const metaAmountUsd = (it.metadata as any)?.payment_amount_usd;
          if (metaAmountUsd !== undefined && metaAmountUsd !== null) {
            return sum + Number(metaAmountUsd);
          }

          const amount = Number(it.amount || 0);
          if (it.currency === 'USD' || !it.currency) return sum + amount;
          const effectiveRate = getEffectiveRate(it.currency, fxRates);
          return sum + (amount / effectiveRate);
        }
        return sum;
      }, 0);
      return Number(total.toFixed(2));
    });
  }

  const _gmvSeries = seriesByDay(finalCharges || [], 14, true);
  const _depositSeries = seriesByDay(finalDeposits || [], 14, false);

  let { data: recentOrders, error: recentOrdersError } = await adminSupabase
    .from('orders')
    .select('id, status, charge, currency, created_at, services(name), users(username, telegram_id)')
    .order('created_at', { ascending: false })
    .limit(8);

  if (recentOrdersError) {
    console.error('[Admin] Recent orders query failed:', recentOrdersError.message);
  }

  let { data: recentTx, error: recentTxError } = await adminSupabase
    .from('transactions')
    .select('id, type, amount, currency, status, created_at')
    .order('created_at', { ascending: false })
    .limit(6);

  if (recentTxError) {
    console.error('[Admin] Recent transactions query failed:', recentTxError.message);
  }

  let { data: providers, error: providersError } = await adminSupabase
    .from('providers')
    .select('name, status, latency_ms, error_rate')
    .order('name', { ascending: true })
    .limit(6);

  if (providersError) {
    console.error('[Admin] Providers query failed:', providersError.message);
  }

  let { data: openTickets, error: ticketsError } = await adminSupabase
    .from('tickets')
    .select('id, subject, status, created_at, users(username, telegram_id)')
    .eq('status', 'open')
    .order('created_at', { ascending: false })
    .limit(5);

  if (ticketsError) {
    console.error('[Admin] Tickets query failed:', ticketsError.message);
  }

  return (
    <AdminPageShell
      title="Dashboard"
      subtitle={`Welcome back, ${user.email}`}
      showStats={true}
      stats={{
        totalUsers: usersCount,
        totalOrders: ordersCount,
        totalProfitUSD: periodProfit,
        providerBalanceUSD: totalProviderBalance,
        totalUserBalancesUSD: totalUsersBalanceUsd,
        activeTickets: openTicketsCount,
        totalGmvUSD: totalGmv,
        totalDepositsUSD: totalDepositsLifetime
      }}
      actions={
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" className="hidden sm:flex h-11 px-5 rounded-xl text-[12px] font-black uppercase tracking-widest border-white/10 hover:bg-white/5">
            <Link href="/admin/announcements">
              <Megaphone className="h-5 w-5 md:mr-2.5" /> <span className="hidden md:inline">Announcements</span>
            </Link>
          </Button>
          <Button asChild className="h-11 px-5 rounded-xl text-[12px] font-black uppercase tracking-widest shadow-lg shadow-blue-600/20">
            <Link href="/admin/tickets">
              <TicketIcon className="h-5 w-5 md:mr-2.5" /> <span className="hidden md:inline">Support</span> {openTickets?.length ? `(${openTickets.length})` : ''}
            </Link>
          </Button>
        </div>
      }
    >

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {canAccess(role, 'orders') && (
        <div className="lg:col-span-2 rounded-2xl border bg-card shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b flex items-center justify-between bg-muted/50">
            <div className="text-[13px] font-black uppercase tracking-widest">Recent Orders</div>
            <Button asChild variant="ghost" className="h-10 text-[13px] font-black uppercase tracking-widest px-5 rounded-xl hover:bg-white/10">
              <Link href="/admin/orders">View all</Link>
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[13px] font-black uppercase tracking-widest text-muted-foreground bg-muted/30">
                  <th className="text-left p-5">ID</th>
                  <th className="text-left p-5">User</th>
                  <th className="text-left p-5">Service</th>
                  <th className="text-left p-5">Cost</th>
                  <th className="text-left p-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(recentOrders || []).map((o) => (
                  <tr key={o.id} className="group hover:bg-white/[0.02] transition-colors">
                    <td className="p-5">
                      <div className="flex flex-col">
                        <span className="font-mono text-[13px] text-muted-foreground">#{String(o.id).slice(0, 8)}</span>
                        <span className="text-[10px] text-muted-foreground uppercase font-black tracking-widest mt-1">
                          {new Date(o.created_at).toLocaleDateString()} {new Date(o.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
                        </span>
                      </div>
                    </td>
                    <td className="p-5 font-bold whitespace-nowrap text-[15px]">
                      @{Array.isArray((o as any).users)
                        ? (o as any).users[0]?.username || '—'
                        : (o as any).users?.username || '—'}
                    </td>
                    <td className="p-5 max-w-[200px] truncate text-[15px]">
                      {Array.isArray((o as any).services)
                        ? (o as any).services[0]?.name || (o as any).service_id
                        : (o as any).services?.name || (o as any).service_id}
                    </td>
                    <td className="p-5 font-bold whitespace-nowrap text-[15px]">
                      <Price amount={Number(o.charge || 0)} fromCurrency={o.currency || 'USD'} />
                    </td>
                    <td className="p-5">
                      <span className={`px-3 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider ${
                        o.status === 'completed' ? 'bg-green-500/10 text-green-700 dark:text-green-400' :
                        o.status === 'processing' ? 'bg-yellow-500/10 text-amber-700 dark:text-amber-400' :
                        o.status === 'failed' ? 'bg-red-500/10 text-red-600 dark:text-red-400' :
                        'bg-muted text-muted-foreground'
                      }`}>{o.status}</span>
                    </td>
                  </tr>
                ))}
                {(!recentOrders || recentOrders.length === 0) && (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-[12px] font-black uppercase tracking-widest text-muted-foreground">
                      No orders yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        )}

        <div className="space-y-6">
          <div className="rounded-2xl border bg-card shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b flex items-center justify-between bg-muted/50">
              <div className="text-[13px] font-black uppercase tracking-widest flex items-center gap-2.5">
                <TicketIcon className="h-5 w-5" /> Open Tickets
              </div>
              <Button asChild variant="ghost" className="h-10 text-[12px] font-black uppercase tracking-widest px-5 rounded-xl hover:bg-white/10">
                <Link href="/admin/tickets">View all</Link>
              </Button>
            </div>
            <div className="p-6 space-y-5">
              {(openTickets || []).map((t) => (
                <Link key={t.id} href={`/admin/tickets/${t.id}`} className="block group">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1.5">
                      <div className="text-[15px] font-bold group-hover:text-blue-500 transition-colors">{t.subject}</div>
                      <div className="text-[11px] text-muted-foreground uppercase tracking-widest font-bold">
                        @{(t.users as any)?.username || (Array.isArray(t.users) && (t.users as any)[0]?.username) || 'unknown'} • {new Date(t.created_at).toLocaleDateString()}
                      </div>
                    </div>
                    <ArrowUpRight className="h-5 w-5 text-muted-foreground group-hover:text-blue-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </Link>
              ))}
              {(!openTickets || openTickets.length === 0) && (
                <div className="text-center py-8 text-muted-foreground text-[11px] font-black uppercase tracking-widest">No open tickets</div>
              )}
            </div>
          </div>

          {canAccess(role, 'providers') && (
          <div className="rounded-2xl border bg-card shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b flex items-center justify-between bg-muted/50">
              <div className="text-[13px] font-black uppercase tracking-widest flex items-center gap-2.5">
                <Server className="h-5 w-5" /> Provider Health
              </div>
            </div>
            <div className="p-6 space-y-4">
              {(providers || []).map((p) => (
                <div key={p.name} className="flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="text-[15px] font-bold">{p.name}</div>
                    <div className="text-[11px] text-muted-foreground font-medium">Lat {p.latency_ms}ms • Err {Number(p.error_rate || 0).toFixed(2)}%</div>
                  </div>
                  <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                    p.status === 'active' ? 'bg-green-500/10 text-green-700 dark:text-green-400' :
                    p.status === 'degraded' ? 'bg-yellow-500/10 text-amber-700 dark:text-amber-400' :
                    'bg-red-500/10 text-red-600 dark:text-red-400'
                  }`}>{p.status}</span>
                </div>
              ))}
              {(!providers || providers.length === 0) && (
                <div className="text-center py-6 text-[11px] font-black uppercase tracking-widest text-muted-foreground">
                  No providers configured
                </div>
              )}
            </div>
          </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-8">
        <div className="rounded-2xl border bg-card shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b bg-muted/50 text-[13px] font-black uppercase tracking-widest">Recent Activity</div>
          <div className="p-6 space-y-4">
            {(recentTx || []).map((t) => (
              <div key={t.id} className="flex items-center justify-between">
                <div className="text-[15px]">
                  <span className="font-black uppercase text-[11px] mr-2">{t.type}</span>{" "}
                  <span className="font-bold">
                    <Price amount={Number(t.amount)} fromCurrency={t.currency || 'USD'} />
                  </span>
                </div>
                <div className={`text-[11px] font-black uppercase tracking-widest ${
                  t.status === 'success' ? 'text-green-700 dark:text-green-400' :
                  t.status === 'failed' ? 'text-red-600 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'
                }`}>{t.status}</div>
              </div>
            ))}
            {(!recentTx || recentTx.length === 0) && (
              <div className="text-center py-8 text-[11px] font-black uppercase tracking-widest text-muted-foreground">
                No recent activity
              </div>
            )}
          </div>
        </div>
        <div className="rounded-2xl border bg-card shadow-sm overflow-hidden lg:col-span-2">
          <div className="px-6 py-4 border-b bg-muted/50 text-[13px] font-black uppercase tracking-widest">Shortcuts</div>
          <div className="p-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {canAccess(role, 'users') && (<Button variant="outline" className="text-[12px] font-black uppercase tracking-widest h-12 rounded-xl border-white/10 hover:bg-white/5" asChild><Link href="/admin/users">Users</Link></Button>)}
            {canAccess(role, 'orders') && (<Button variant="outline" className="text-[12px] font-black uppercase tracking-widest h-12 rounded-xl border-white/10 hover:bg-white/5" asChild><Link href="/admin/orders">Orders</Link></Button>)}
            {canAccess(role, 'services') && (<Button variant="outline" className="text-[12px] font-black uppercase tracking-widest h-12 rounded-xl border-white/10 hover:bg-white/5" asChild><Link href="/admin/services">Services</Link></Button>)}
            {canAccess(role, 'providers') && (<Button variant="outline" className="text-[12px] font-black uppercase tracking-widest h-12 rounded-xl border-white/10 hover:bg-white/5" asChild><Link href="/admin/providers">Providers</Link></Button>)}
          </div>
        </div>
      </div>
    </AdminPageShell>
  );
}
