import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

import { Users, ShoppingCart, DollarSign, Wallet, Server, ArrowUpRight, ArrowDownRight, Megaphone, Ticket as TicketIcon, Coins } from 'lucide-react';
import Sparkline from '@/features/admin/components/sparkline';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { getAdminContext, canAccess } from '@/lib/auth';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { Price } from '@/features/admin/components/Price';

export default async function Home() {
  const supabase = createClient();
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
  
  const creatorId = 7082006016;
  
  const [usersRes, ordersRes, totalBalanceRes] = await Promise.all([
    supabase.from('users').select('id', { count: 'exact', head: true }).neq('telegram_id', creatorId),
    supabase.from('orders').select('id, users!inner(telegram_id)', { count: 'exact', head: true }).neq('users.telegram_id', creatorId),
    supabase.from('users').select('balance').neq('telegram_id', creatorId),
  ]);
  
  let usersCount = usersRes.count;
  let ordersCount = ordersRes.count;
  let totalUsersBalance = (totalBalanceRes.data || []).reduce((sum, u) => sum + Number(u.balance || 0), 0);

  if (usersRes.error || ordersRes.error || totalBalanceRes.error) {
    console.error('Admin Dashboard: Error fetching counts with regular client:', { 
      usersError: usersRes.error, 
      ordersError: ordersRes.error,
      balanceError: totalBalanceRes.error 
    });
    if (role === 'owner') {
      const adminClient = createAdminClient();

      const [adminUsersRes, adminOrdersRes, adminBalanceRes] = await Promise.all([
        adminClient.from('users').select('id', { count: 'exact', head: true }).neq('telegram_id', creatorId),
        adminClient.from('orders').select('id, users!inner(telegram_id)', { count: 'exact', head: true }).neq('users.telegram_id', creatorId),
        adminClient.from('users').select('balance').neq('telegram_id', creatorId),
      ]);
      usersCount = adminUsersRes.count;
      ordersCount = adminOrdersRes.count;
      totalUsersBalance = (adminBalanceRes.data || []).reduce((sum, u) => sum + Number(u.balance || 0), 0);
    }
  }

  const { data: deposits, error: depositsError } = await supabase
    .from('transactions')
    .select('amount, created_at, users!inner(telegram_id)')
    .eq('type', 'add_fund')
    .eq('status', 'success')
    .neq('users.telegram_id', creatorId)
    .limit(5000);
  
  let finalDeposits = deposits;
  if (depositsError && role === 'owner') {
    const { data: adminDeposits } = await createAdminClient()
      .from('transactions')
      .select('amount, created_at, users!inner(telegram_id)')
      .eq('type', 'add_fund')
      .eq('status', 'success')
      .neq('users.telegram_id', creatorId)
      .limit(5000);
    finalDeposits = adminDeposits;
  }
  
  const { data: charges, error: chargesError } = await supabase
    .from('transactions')
    .select('amount, created_at, users!inner(telegram_id)')
    .eq('type', 'order_charge')
    .eq('status', 'success')
    .neq('users.telegram_id', creatorId)
    .limit(5000);

  let finalCharges = charges;
  if (chargesError && role === 'owner') {
    const { data: adminCharges } = await createAdminClient()
      .from('transactions')
      .select('amount, created_at, users!inner(telegram_id)')
      .eq('type', 'order_charge')
      .eq('status', 'success')
      .neq('users.telegram_id', creatorId)
      .limit(5000);
    finalCharges = adminCharges;
  }

  const gmv = Math.abs((finalCharges || []).reduce((sum, t) => sum + Number(t.amount || 0), 0));
  const totalDeposits = Math.abs((finalDeposits || []).reduce((sum, t) => sum + Number(t.amount || 0), 0));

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

  function seriesByDay(items: { amount: any; created_at?: any }[], n = 14) {
    const days = lastNDays(n);
    return days.map((day) => {
      const next = new Date(day);
      next.setDate(day.getDate() + 1);
      const total = (items || []).reduce((sum, it) => {
        const ts = new Date((it as any).created_at);
        return ts >= day && ts < next ? sum + Number(it.amount || 0) : sum;
      }, 0);
      return Number(total.toFixed(2));
    });
  }

  const gmvSeries = seriesByDay(finalCharges || [], 14);
  const depositSeries = seriesByDay(finalDeposits || [], 14);

  let { data: recentOrders, error: recentOrdersError } = await supabase
    .from('orders')
    .select('id, status, charge, currency, created_at, services(name), users!inner(username, telegram_id)')
    .neq('users.telegram_id', creatorId)
    .order('created_at', { ascending: false })
    .limit(8);

  if (recentOrdersError && role === 'owner') {
    const { data: adminOrders } = await createAdminClient()
      .from('orders')
      .select('id, status, charge, currency, created_at, services(name), users!inner(username, telegram_id)')
      .neq('users.telegram_id', creatorId)
      .order('created_at', { ascending: false })
      .limit(8);
    recentOrders = adminOrders;
  }

  let { data: recentTx, error: recentTxError } = await supabase
    .from('transactions')
    .select('type, amount, currency, status, created_at, users!inner(telegram_id)')
    .neq('users.telegram_id', creatorId)
    .order('created_at', { ascending: false })
    .limit(6);

  if (recentTxError && role === 'owner') {
    const { data: adminTx } = await createAdminClient()
      .from('transactions')
      .select('type, amount, currency, status, created_at, users!inner(telegram_id)')
      .neq('users.telegram_id', creatorId)
      .order('created_at', { ascending: false })
      .limit(6);
    recentTx = adminTx;
  }

  let { data: providers, error: providersError } = await supabase
    .from('providers')
    .select('name, status, latency_ms, error_rate')
    .order('name', { ascending: true })
    .limit(6);

  if (providersError && role === 'owner') {
    const { data: adminProviders } = await createAdminClient()
      .from('providers')
      .select('name, status, latency_ms, error_rate')
      .order('name', { ascending: true })
      .limit(6);
    providers = adminProviders;
  }

  let { data: openTickets, error: ticketsError } = await supabase
    .from('tickets')
    .select('id, subject, status, created_at, users!inner(username, telegram_id)')
    .eq('status', 'open')
    .neq('users.telegram_id', creatorId)
    .order('created_at', { ascending: false })
    .limit(5);

  if (ticketsError && role === 'owner') {
    const { data: adminTickets } = await createAdminClient()
      .from('tickets')
      .select('id, subject, status, created_at, users!inner(username, telegram_id)')
      .eq('status', 'open')
      .neq('users.telegram_id', creatorId)
      .order('created_at', { ascending: false })
      .limit(5);
    openTickets = adminTickets;
  }

  return (
    <AdminPageShell
      title="Dashboard"
      subtitle={`Welcome back, ${user.email}`}
      actions={
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/announcements">
              <Megaphone className="h-4 w-4 md:mr-2" /> <span className="hidden md:inline">Announcements</span>
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/admin/tickets">
              <TicketIcon className="h-4 w-4 md:mr-2" /> <span className="hidden md:inline">Support</span> {openTickets?.length ? `(${openTickets.length})` : ''}
            </Link>
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-lg border p-4 bg-card shadow-sm">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Users</div>
            <Users className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="text-2xl md:text-3xl font-black mt-1">{usersCount ?? 0}</div>
        </div>
        <div className="rounded-lg border p-4 bg-card shadow-sm">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Orders</div>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="text-2xl md:text-3xl font-black mt-1">{ordersCount ?? 0}</div>
        </div>
        {canAccess(role, 'dashboard') && (
        <div className="rounded-lg border p-4 bg-card shadow-sm">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">GMV</div>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="text-2xl md:text-3xl font-black mt-1">
            <Price amount={gmv} />
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <Sparkline values={gmvSeries} />
          </div>
        </div>
        )}
        {canAccess(role, 'deposits') && (
        <div className="rounded-lg border p-4 bg-card shadow-sm">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Deposits</div>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="text-2xl md:text-3xl font-black mt-1">
            <Price amount={totalDeposits} />
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <Sparkline values={depositSeries} />
          </div>
        </div>
        )}
        {(role === 'owner' || role === 'admin') && (
        <div className="rounded-lg border p-4 bg-card shadow-sm">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">User Balances</div>
            <Coins className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="text-2xl md:text-3xl font-black mt-1">
            <Price amount={totalUsersBalance} />
          </div>
          <div className="mt-1 text-[10px] text-muted-foreground font-medium uppercase tracking-tight">
            Combined platform liquidity
          </div>
        </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {canAccess(role, 'orders') && (
        <div className="lg:col-span-2 rounded-lg border bg-card shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b flex items-center justify-between bg-muted/50">
            <div className="text-[11px] font-black uppercase tracking-widest">Recent Orders</div>
            <Button asChild variant="ghost" size="sm" className="h-7 text-[11px] font-black uppercase tracking-widest px-3">
              <Link href="/admin/orders">View all</Link>
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] font-black uppercase tracking-widest text-muted-foreground bg-muted/30">
                  <th className="text-left p-4">ID</th>
                  <th className="text-left p-4">User</th>
                  <th className="text-left p-4">Service</th>
                  <th className="text-left p-4">Cost</th>
                  <th className="text-left p-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(recentOrders || []).map((o) => (
                  <tr key={o.id} className="group hover:bg-muted/50 transition-colors">
                    <td className="p-4 font-mono text-[11px] text-muted-foreground">{String(o.id).slice(0, 8)}</td>
                    <td className="p-4 font-bold whitespace-nowrap text-[13px]">
                      @{Array.isArray((o as any).users)
                        ? (o as any).users[0]?.username || '—'
                        : (o as any).users?.username || '—'}
                    </td>
                    <td className="p-4 max-w-[200px] truncate text-[13px]">
                      {Array.isArray((o as any).services)
                        ? (o as any).services[0]?.name || (o as any).service_id
                        : (o as any).services?.name || (o as any).service_id}
                    </td>
                    <td className="p-4 font-bold whitespace-nowrap text-[13px]">
                      <Price amount={Number(o.charge || 0)} fromCurrency={o.currency || 'USD'} />
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        o.status === 'complete' ? 'bg-green-500/10 text-green-500' :
                        o.status === 'processing' ? 'bg-yellow-500/10 text-yellow-500' :
                        o.status === 'failed' ? 'bg-red-500/10 text-red-500' :
                        'bg-muted text-muted-foreground'
                      }`}>{o.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )}

        <div className="space-y-4">
          <div className="rounded-lg border bg-card shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b flex items-center justify-between bg-muted/50">
              <div className="text-[11px] font-black uppercase tracking-widest flex items-center gap-2">
                <TicketIcon className="h-4 w-4" /> Open Tickets
              </div>
              <Button asChild variant="ghost" size="sm" className="h-7 text-[10px] font-black uppercase tracking-widest px-3">
                <Link href="/admin/tickets">View all</Link>
              </Button>
            </div>
            <div className="p-4 space-y-4">
              {(openTickets || []).map((t) => (
                <Link key={t.id} href={`/admin/tickets/${t.id}`} className="block group">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <div className="text-sm font-bold group-hover:text-blue-500 transition-colors">{t.subject}</div>
                      <div className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">
                        @{(t.users as any)?.username || (Array.isArray(t.users) && (t.users as any)[0]?.username) || 'unknown'} • {new Date(t.created_at).toLocaleDateString()}
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-blue-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </Link>
              ))}
              {(!openTickets || openTickets.length === 0) && (
                <div className="text-center py-6 text-muted-foreground text-[10px] font-black uppercase tracking-widest">No open tickets</div>
              )}
            </div>
          </div>

          {canAccess(role, 'providers') && (
          <div className="rounded-lg border bg-card shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b flex items-center justify-between bg-muted/50">
              <div className="text-[11px] font-black uppercase tracking-widest flex items-center gap-2">
                <Server className="h-4 w-4" /> Provider Health
              </div>
            </div>
            <div className="p-4 space-y-3">
              {(providers || []).map((p) => (
                <div key={p.name} className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold">{p.name}</div>
                    <div className="text-[10px] text-muted-foreground font-medium">Lat {p.latency_ms}ms • Err {Number(p.error_rate || 0).toFixed(2)}%</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                    p.status === 'active' ? 'bg-green-500/10 text-green-500' :
                    p.status === 'degraded' ? 'bg-yellow-500/10 text-yellow-500' :
                    'bg-red-500/10 text-red-500'
                  }`}>{p.status}</span>
                </div>
              ))}
            </div>
          </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pb-8">
        <div className="rounded-lg border bg-card shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b bg-muted/50 text-[11px] font-black uppercase tracking-widest">Recent Activity</div>
          <div className="p-4 space-y-3">
            {(recentTx || []).map((t, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="text-sm">
                  <span className="font-black uppercase text-[10px]">{t.type}</span>{" "}
                  <span className="font-bold">
                    <Price amount={Number(t.amount)} fromCurrency={t.currency || 'USD'} />
                  </span>
                </div>
                <div className={`text-[10px] font-black uppercase ${
                  t.status === 'success' ? 'text-green-500' :
                  t.status === 'failed' ? 'text-red-500' : 'text-yellow-500'
                }`}>{t.status}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-lg border bg-card shadow-sm overflow-hidden lg:col-span-2">
          <div className="px-4 py-3 border-b bg-muted/50 text-[11px] font-black uppercase tracking-widest">Shortcuts</div>
          <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {canAccess(role, 'users') && (<Button variant="outline" size="sm" className="text-[10px] font-black uppercase tracking-widest h-9" asChild><Link href="/admin/users">Users</Link></Button>)}
            {canAccess(role, 'orders') && (<Button variant="outline" size="sm" className="text-[10px] font-black uppercase tracking-widest h-9" asChild><Link href="/admin/orders">Orders</Link></Button>)}
            {canAccess(role, 'services') && (<Button variant="outline" size="sm" className="text-[10px] font-black uppercase tracking-widest h-9" asChild><Link href="/admin/services">Services</Link></Button>)}
            {canAccess(role, 'providers') && (<Button variant="outline" size="sm" className="text-[10px] font-black uppercase tracking-widest h-9" asChild><Link href="/admin/providers">Providers</Link></Button>)}
          </div>
        </div>
      </div>
    </AdminPageShell>
  );
}
