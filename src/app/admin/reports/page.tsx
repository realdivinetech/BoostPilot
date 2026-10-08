import { getAdminContext, canAccess } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { 
  TrendingUp, 
  ShoppingBag, 
  DollarSign, 
  ArrowUpRight, 
  ArrowDownRight, 
  Activity,
  Award,
  Zap
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/shared/utils';

export const dynamic = 'force-dynamic';

export default async function ReportsPage() {
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'dashboard')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
      </div>
    );
  }

  const adminSupabase = createAdminClient();

  // Fetch data for reports
  const [ordersRes, usersRes, topServicesRes] = await Promise.all([
    adminSupabase.from('orders')
      .select('charge, charge_usd, cost, status, created_at')
      .not('status', 'in', '("cancelled","failed","refunded")'),
    adminSupabase.from('users').select('id, username, total_spent_usd, balance').order('total_spent_usd', { ascending: false }).limit(10),
    adminSupabase.rpc('get_top_services', { limit_count: 10 })
  ]);

  // Fetch statuses + creation dates for the success-rate calculation
  const { data: allOrdersStatus } = await adminSupabase.from('orders').select('status, created_at');

  // If RPC doesn't exist, we fallback to a manual aggregation (not ideal but works for small/medium DBs)
  let topServices: any[] = topServicesRes.data || [];
  if (!topServices || topServices.length === 0) {
     const { data: allOrders } = await adminSupabase
       .from('orders')
       .select('service_id, service:services(name)')
       .order('created_at', { ascending: false })
       .limit(1000);
     
     const counts: Record<number, { name: string, count: number }> = {};
     allOrders?.forEach(o => {
        if (!o.service_id) return;
        const serviceName = (o.service as any)?.name || `Service #${o.service_id}`;
        if (!counts[o.service_id]) counts[o.service_id] = { name: serviceName, count: 0 };
        counts[o.service_id].count++;
     });
     topServices = Object.values(counts).sort((a, b) => b.count - a.count).slice(0, 10);
  }

  const orders = ordersRes.data || [];
  const topUsers = usersRes.data || [];

  // Calculate metrics (using charge_usd for canonical USD values)
  const totalRevenue = orders.reduce((sum, o) => sum + (o.charge_usd || 0), 0);
  const totalCost = orders.reduce((sum, o) => sum + (o.cost || 0), 0);
  const totalProfit = totalRevenue - totalCost;

  // Windowed deltas for the trend badges - real period-over-period, not hardcoded
  const now = new Date().getTime();
  const DAY = 24 * 60 * 60 * 1000;
  const inWindow = (iso: string | undefined, lo: number, hi: number) => {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    return Number.isFinite(t) && t >= lo && t < hi;
  };
  const sumCharge = (rows: any[], lo: number, hi: number) =>
    rows.reduce((s, o) => s + (inWindow(o.created_at, lo, hi) ? (o.charge_usd || 0) : 0), 0);
  const sumCost = (rows: any[], lo: number, hi: number) =>
    rows.reduce((s, o) => s + (inWindow(o.created_at, lo, hi) ? (o.cost || 0) : 0), 0);

  const revLast30 = sumCharge(orders, now - 30 * DAY, now);
  const revPrior30 = sumCharge(orders, now - 60 * DAY, now - 30 * DAY);
  const profitLast30 = revLast30 - sumCost(orders, now - 30 * DAY, now);
  const profitPrior30 = revPrior30 - sumCost(orders, now - 60 * DAY, now - 30 * DAY);
  const marginLast30 = revLast30 > 0 ? (profitLast30 / revLast30) * 100 : 0;
  const marginPrior30 = revPrior30 > 0 ? (profitPrior30 / revPrior30) * 100 : 0;

  // Order success rate over settled (non in-flight) orders, windowed so a trend is real
  const IN_FLIGHT = new Set(['pending', 'processing', 'in_progress', 'refilling']);
  const rateFor = (rows: any[], lo: number, hi: number) => {
    const settled = rows.filter(o => inWindow(o.created_at, lo, hi) && !IN_FLIGHT.has(o.status));
    if (settled.length === 0) return 0;
    const success = settled.filter(o => o.status === 'completed' || o.status === 'partial').length;
    return (success / settled.length) * 100;
  };
  const successRate = rateFor(allOrdersStatus || [], now - 30 * DAY, now);
  const successPrior = rateFor(allOrdersStatus || [], now - 60 * DAY, now - 30 * DAY);
  const settledTotal = (allOrdersStatus || []).filter(o => !IN_FLIGHT.has(o.status)).length;

  const pctTrend = (current: number, prior: number) => {
    if (prior <= 0) return '+0%';
    const delta = ((current - prior) / prior) * 100;
    return `${delta >= 0 ? '+' : ''}${delta.toFixed(0)}%`;
  };

  return (
    <AdminPageShell 
      title="Analytics & Reports" 
      subtitle="Deep dive into your business performance"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        <MetricCard 
          title="Gross Revenue" 
          value={`$${totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
          subValue={`$${revLast30.toLocaleString()} last 30d`}
          icon={<DollarSign className="h-6 w-6" />}
          trend={pctTrend(revLast30, revPrior30)}
          color="blue"
        />
        <MetricCard 
          title="Net Profit" 
          value={`$${totalProfit.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
          subValue={`$${profitLast30.toLocaleString()} last 30d`}
          icon={<TrendingUp className="h-6 w-6" />}
          trend={pctTrend(profitLast30, profitPrior30)}
          color="emerald"
        />
        <MetricCard 
          title="Avg. Margin" 
          value={`${totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : '0.0'}%`}
          subValue="On all orders"
          icon={<Activity className="h-6 w-6" />}
          trend={pctTrend(marginLast30, marginPrior30)}
          color="amber"
        />
        <MetricCard 
          title="Order Success" 
          value={`${successRate.toFixed(1)}%`}
          subValue={`${settledTotal.toLocaleString()} settled orders`}
          icon={<ShoppingBag className="h-6 w-6" />}
          trend={pctTrend(successRate, successPrior)}
          color="purple"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Top Customers */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-3">
              <Award className="h-5 w-5 text-amber-600 dark:text-amber-400" /> Top Customers
            </h2>
          </div>
          <div className="border border-white/5 rounded-[2rem] bg-card/30 overflow-hidden backdrop-blur-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-white/5 bg-white/5">
                    <th className="py-5 px-8 text-[11px] font-black uppercase tracking-widest text-muted-foreground">User</th>
                    <th className="py-5 px-8 text-[11px] font-black uppercase tracking-widest text-muted-foreground whitespace-nowrap">Spent</th>
                    <th className="py-5 px-8 text-[11px] font-black uppercase tracking-widest text-muted-foreground text-right whitespace-nowrap">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {topUsers.length > 0 ? topUsers.map((u, i) => (
                    <tr key={u.id} className="group hover:bg-white/5 transition-colors">
                      <td className="py-5 px-8">
                        <div className="flex items-center gap-3">
                          <span className="text-[12px] font-bold text-muted-foreground w-4">{i + 1}</span>
                          <span className="font-black text-[15px]">@{u.username || 'unknown'}</span>
                        </div>
                      </td>
                      <td className="py-5 px-8 whitespace-nowrap">
                        <span className="font-black text-[15px] text-emerald-700 dark:text-emerald-400">${Number(u.total_spent_usd || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                      </td>
                      <td className="py-5 px-8 text-right whitespace-nowrap">
                        <span className="font-mono text-[13px] text-muted-foreground">${Number(u.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={3} className="py-12 px-8 text-center text-[12px] font-black uppercase tracking-widest text-muted-foreground">
                        No customer data yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Top Services */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-3">
              <Zap className="h-5 w-5 text-blue-500" /> Hot Services
            </h2>
          </div>
          <div className="border border-white/5 rounded-[2rem] bg-card/30 overflow-hidden backdrop-blur-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-white/5 bg-white/5">
                    <th className="py-5 px-8 text-[11px] font-black uppercase tracking-widest text-muted-foreground">Service</th>
                    <th className="py-5 px-8 text-[11px] font-black uppercase tracking-widest text-muted-foreground text-right whitespace-nowrap">Orders</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {topServices.length > 0 ? topServices.map((s, i) => (
                    <tr key={`${s.name}-${i}`} className="group hover:bg-white/5 transition-colors">
                      <td className="py-5 px-8">
                        <div className="flex items-center gap-3">
                          <span className="text-[12px] font-bold text-muted-foreground w-4">{i + 1}</span>
                          <span className="font-black text-[15px] line-clamp-1">{s.name}</span>
                        </div>
                      </td>
                      <td className="py-5 px-8 text-right">
                        <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 font-black px-3">{Number(s.count || 0).toLocaleString()} orders</Badge>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={2} className="py-12 px-8 text-center text-[12px] font-black uppercase tracking-widest text-muted-foreground">
                        No service data yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </AdminPageShell>
  );
}

type MetricColor = 'blue' | 'emerald' | 'amber' | 'purple';

function MetricCard({ title, value, subValue, icon, trend, color }: {
  title: string;
  value: string;
  subValue: string;
  icon: React.ReactNode;
  trend: string;
  color: MetricColor;
}) {
  const colorStyles: Record<MetricColor, string> = {
    blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 shadow-blue-500/10",
    emerald: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 shadow-emerald-500/10",
    amber: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 shadow-amber-500/10",
    purple: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20 shadow-purple-500/10",
  };

  const isPositive = trend.startsWith('+');

  return (
    <div className="border border-white/5 rounded-[2.5rem] bg-card/30 p-8 space-y-6 backdrop-blur-md transition-all hover:scale-[1.02] hover:bg-white/5 group">
      <div className="flex justify-between items-start">
        <div className={cn("h-14 w-14 rounded-2xl flex items-center justify-center border transition-all group-hover:scale-110", colorStyles[color])}>
          {icon}
        </div>
        <Badge variant="outline" className={cn(
          "h-7 rounded-lg px-2 text-[10px] font-black border-none",
          isPositive ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-red-500/10 text-red-600 dark:text-red-400"
        )}>
          {isPositive ? <ArrowUpRight className="h-3 w-3 mr-1" /> : <ArrowDownRight className="h-3 w-3 mr-1" />}
          {trend}
        </Badge>
      </div>
      <div className="space-y-1">
        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground">{title}</p>
        <p className="text-3xl font-black">{value}</p>
        <p className="text-[12px] font-bold text-muted-foreground uppercase tracking-widest">{subValue}</p>
      </div>
    </div>
  );
}
