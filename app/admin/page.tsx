import { createClient } from '@/utils/supabase/server';
import { Users, ShoppingCart, DollarSign, Wallet, Server, ArrowUpRight, ArrowDownRight, Megaphone, Ticket as TicketIcon } from 'lucide-react';
import Sparkline from '@/components/sparkline';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { getAdminContext, canAccess } from '@/utils/auth';
import AdminPageShell from '@/components/admin/AdminPageShell';

export default async function Home() {
  const supabase = createClient();
  const { role, user } = await getAdminContext();
  if (!user) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }
  
  const [{ count: usersCount }, { count: ordersCount }] = await Promise.all([
    supabase.from('users').select('id', { count: 'exact', head: true }),
    supabase.from('orders').select('id', { count: 'exact', head: true }),
  ]);
  
  const { data: deposits } = await supabase
    .from('transactions')
    .select('amount')
    .eq('type', 'add_fund')
    .eq('status', 'success')
    .limit(5000);
  
  const { data: charges } = await supabase
    .from('transactions')
    .select('amount')
    .eq('type', 'order_charge')
    .eq('status', 'success')
    .limit(5000);
  
  const gmv = Math.abs((charges || []).reduce((sum, t) => sum + Number(t.amount || 0), 0));
  const totalDeposits = (deposits || []).reduce((sum, t) => sum + Number(t.amount || 0), 0);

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

  const gmvSeries = seriesByDay(charges || [], 14);
  const depositSeries = seriesByDay(deposits || [], 14);

  const { data: recentOrders } = await supabase
    .from('orders')
    .select('id, status, cost, currency, created_at, services(name), users(username)')
    .order('created_at', { ascending: false })
    .limit(8);

  const { data: recentTx } = await supabase
    .from('transactions')
    .select('type, amount, currency, status, created_at')
    .order('created_at', { ascending: false })
    .limit(6);

  const { data: providers } = await supabase
    .from('providers')
    .select('name, status, latency_ms, error_rate')
    .order('name', { ascending: true })
    .limit(6);

  const { data: openTickets } = await supabase
    .from('tickets')
    .select('id, subject, status, created_at, users(username)')
    .eq('status', 'open')
    .order('created_at', { ascending: false })
    .limit(5);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground text-blue-500 font-bold">Welcome back, {user.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/announcements">
              <Megaphone className="h-4 w-4 mr-2" /> Announcements
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/admin/tickets">
              <TicketIcon className="h-4 w-4 mr-2" /> Support {openTickets?.length ? `(${openTickets.length})` : ''}
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-lg border p-4 bg-card">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">Users</div>
            <Users className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="text-3xl font-bold mt-2">{usersCount ?? 0}</div>
        </div>
        <div className="rounded-lg border p-4 bg-card">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">Orders</div>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="text-3xl font-bold mt-2">{ordersCount ?? 0}</div>
        </div>
        {canAccess(role, 'dashboard') && (
        <div className="rounded-lg border p-4 bg-card">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">GMV</div>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="text-3xl font-bold mt-2">$ {gmv.toFixed(2)}</div>
          <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <ArrowUpRight className="h-3 w-3" />
            <Sparkline values={gmvSeries} />
          </div>
        </div>
        )}
        {canAccess(role, 'deposits') && (
        <div className="rounded-lg border p-4 bg-card">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">Deposits</div>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="text-3xl font-bold mt-2">$ {totalDeposits.toFixed(2)}</div>
          <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <ArrowDownRight className="h-3 w-3" />
            <Sparkline values={depositSeries} />
          </div>
        </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {canAccess(role, 'orders') && (
        <div className="lg:col-span-2 rounded-lg border bg-card">
          <div className="px-4 py-3 border-b flex items-center justify-between">
            <div className="font-semibold">Recent Orders</div>
          </div>
          <div className="p-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground">
                  <th className="text-left font-medium p-2">ID</th>
                  <th className="text-left font-medium p-2">User</th>
                  <th className="text-left font-medium p-2">Service</th>
                  <th className="text-left font-medium p-2">Cost</th>
                  <th className="text-left font-medium p-2">Status</th>
                  <th className="text-left font-medium p-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {(recentOrders || []).map((o) => (
                  <tr key={o.id} className="border-t">
                    <td className="p-2 font-mono text-xs">{String(o.id).slice(0, 8)}...</td>
                    <td className="p-2">
                      {Array.isArray((o as any).users)
                        ? (o as any).users[0]?.username || '—'
                        : (o as any).users?.username || '—'}
                    </td>
                    <td className="p-2">
                      {Array.isArray((o as any).services)
                        ? (o as any).services[0]?.name || (o as any).service_id
                        : (o as any).services?.name || (o as any).service_id}
                    </td>
                    <td className="p-2">{o.currency} {Number(o.cost).toFixed(2)}</td>
                    <td className="p-2">
                      <span className={`px-2 py-1 rounded text-xs ${
                        o.status === 'complete' ? 'bg-green-600 text-white' :
                        o.status === 'processing' ? 'bg-yellow-500 text-white' :
                        o.status === 'failed' ? 'bg-red-600 text-white' :
                        'bg-muted text-muted-foreground'
                      }`}>{o.status}</span>
                    </td>
                    <td className="p-2">{new Date(o.created_at).toLocaleString()}</td>
                  </tr>
                ))}
                {(!recentOrders || recentOrders.length === 0) && (
                  <tr>
                    <td className="p-2 text-muted-foreground" colSpan={6}>No orders yet</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        )}

        <div className="rounded-lg border bg-card">
          <div className="px-4 py-3 border-b flex items-center justify-between">
            <div className="font-semibold flex items-center gap-2"><TicketIcon className="h-4 w-4" /> Open Tickets</div>
            <Button asChild variant="ghost" size="sm" className="h-7 text-xs">
              <Link href="/admin/tickets">View all</Link>
            </Button>
          </div>
          <div className="p-4 space-y-4">
            {(openTickets || []).map((t) => (
              <Link key={t.id} href={`/admin/tickets/${t.id}`} className="block group">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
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
              <div className="text-center py-6 text-muted-foreground text-sm">No open tickets</div>
            )}
          </div>
        </div>

        {canAccess(role, 'providers') && (
        <div className="rounded-lg border bg-card">
          <div className="px-4 py-3 border-b flex items-center justify-between">
            <div className="font-semibold flex items-center gap-2"><Server className="h-4 w-4" /> Provider Health</div>
          </div>
          <div className="p-4 space-y-3">
            {(providers || []).map((p) => (
              <div key={p.name} className="flex items-center justify-between">
                <div>
                  <div className="font-medium">{p.name}</div>
                  <div className="text-xs text-muted-foreground">Latency {p.latency_ms}ms • Error {Number(p.error_rate || 0).toFixed(2)}%</div>
                </div>
                <span className={`px-2 py-1 rounded text-xs ${
                  p.status === 'active' ? 'bg-green-600 text-white' :
                  p.status === 'degraded' ? 'bg-yellow-500 text-white' :
                  'bg-red-600 text-white'
                }`}>{p.status}</span>
              </div>
            ))}
            {(!providers || providers.length === 0) && (
              <div className="text-sm text-muted-foreground">No providers configured</div>
            )}
          </div>
        </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-lg border bg-card">
          <div className="px-4 py-3 border-b font-semibold">Activity</div>
          <div className="p-4 space-y-3">
            {(recentTx || []).map((t, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="text-sm">
                  <span className="font-medium">{t.type}</span> {t.currency} {Number(t.amount).toFixed(2)}
                </div>
                <div className={`text-xs ${
                  t.status === 'success' ? 'text-green-600' :
                  t.status === 'failed' ? 'text-red-600' : 'text-yellow-600'
                }`}>{t.status}</div>
              </div>
            ))}
            {(!recentTx || recentTx.length === 0) && (
              <div className="text-sm text-muted-foreground">No recent activity</div>
            )}
          </div>
        </div>
        <div className="rounded-lg border bg-card lg:col-span-2">
          <div className="px-4 py-3 border-b font-semibold">Shortcuts</div>
          <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
            {canAccess(role, 'users') && (<Button variant="outline" asChild><Link href="/users">Manage Users</Link></Button>)}
            {canAccess(role, 'orders') && (<Button variant="outline" asChild><Link href="/orders">View Orders</Link></Button>)}
            {canAccess(role, 'services') && (<Button variant="outline" asChild><Link href="/services">Edit Services</Link></Button>)}
            {canAccess(role, 'providers') && (<Button variant="outline" asChild><Link href="/providers">Providers</Link></Button>)}
            {canAccess(role, 'promotions') && (<Button variant="outline" asChild><Link href="/promotions">Promotions</Link></Button>)}
            {canAccess(role, 'deposits') && (<Button variant="outline" asChild><Link href="/deposits">Deposits</Link></Button>)}
            {canAccess(role, 'fx') && (<Button variant="outline" asChild><Link href="/fx">FX Rates</Link></Button>)}
            {canAccess(role, 'notifications') && (<Button variant="outline" asChild><Link href="/notifications">Notifications</Link></Button>)}
          </div>
        </div>
      </div>
    </div>
  );
}
