'use client';

import { useState, useMemo } from 'react';
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from '@/components/ui/button';
import {
  Edit,
  X,
  Search,
  ChevronDown,
  ShoppingCart,
  CheckCircle2,
  Clock,
  TrendingUp,
  AlertCircle,
  ExternalLink,
  Filter,
} from 'lucide-react';
import { updateOrderStatus } from '@/features/orders/actions';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { useCurrency } from '@/features/admin/context/CurrencyContext';
import { ClientPortal } from '@/components/ui/client-portal';

interface Order {
  id: string;
  provider_order_id?: string;
  service_id: number;
  link: string;
  quantity: number;
  status: string;
  cost: number;
  charge?: number;
  charge_usd?: number;
  currency: string;
  start_count?: number;
  remaining?: number;
  created_at: string;
  users?: { username: string; currency: string } | { username: string; currency: string }[];
  services?: {
    name: string;
    providers?: { name: string };
  };
}

interface FXRate {
  target_currency: string;
  rate: number;
  spread_pct?: number;
}

interface OrdersClientProps {
  initialOrders: Order[];
  fxRates: FXRate[];
  role?: string;
}

const STATUS_CONFIG: Record<string, { label: string; className: string; dot: string }> = {
  completed:   { label: 'Completed',   className: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',  dot: 'bg-emerald-400' },
  processing:  { label: 'Processing',  className: 'bg-blue-500/10 text-blue-400 border-blue-500/20',           dot: 'bg-blue-400' },
  in_progress: { label: 'In Progress', className: 'bg-blue-500/10 text-blue-400 border-blue-500/20',           dot: 'bg-blue-400' },
  pending:     { label: 'Pending',     className: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',     dot: 'bg-yellow-400' },
  awaiting:    { label: 'Awaiting',    className: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',     dot: 'bg-yellow-400' },
  partial:     { label: 'Partial',     className: 'bg-orange-500/10 text-orange-400 border-orange-500/20',     dot: 'bg-orange-400' },
  refilling:   { label: 'Refilling',   className: 'bg-purple-500/10 text-purple-400 border-purple-500/20',    dot: 'bg-purple-400' },
  cancelled:   { label: 'Cancelled',   className: 'bg-red-500/10 text-red-400 border-red-500/20',              dot: 'bg-red-400' },
  failed:      { label: 'Failed',      className: 'bg-red-500/10 text-red-400 border-red-500/20',              dot: 'bg-red-400' },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status.toLowerCase()] ?? {
    label: status,
    className: 'bg-muted/30 text-muted-foreground border-muted/20',
    dot: 'bg-muted-foreground',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${cfg.className}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} shrink-0`} />
      {cfg.label}
    </span>
  );
}

export default function OrdersClient({ initialOrders, fxRates, role }: OrdersClientProps) {
  const { currency: adminCurrency } = useCurrency();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [newStartCount, setNewStartCount] = useState<number | ''>('');
  const [newRemains, setNewRemains] = useState<number | ''>('');
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filteredOrders = useMemo(() => initialOrders.filter(o => {
    const username = Array.isArray(o.users) ? o.users[0]?.username : o.users?.username;
    const matchesSearch =
      (username?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
      o.id.includes(searchQuery) ||
      (o.service_id && String(o.service_id).includes(searchQuery)) ||
      (o.services?.name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
      o.link.toLowerCase().includes(searchQuery.toLowerCase());
    const statusValue = o.status.toLowerCase();
    const matchesStatus = statusFilter === 'all' || statusValue === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  }), [initialOrders, searchQuery, statusFilter]);

  // Stats
  const stats = useMemo(() => {
    const total = initialOrders.length;
    const completed = initialOrders.filter(o => o.status === 'completed').length;
    const active = initialOrders.filter(o => ['processing', 'in_progress', 'refilling'].includes(o.status)).length;
    const failed = initialOrders.filter(o => ['failed', 'cancelled'].includes(o.status)).length;
    return { total, completed, active, failed };
  }, [initialOrders]);

  const handleOpenEdit = (order: Order) => {
    setCurrentOrder(order);
    setNewStatus(order.status);
    setNewStartCount(order.start_count ?? '');
    setNewRemains(order.remaining ?? '');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrder) return;
    setLoading(true);
    try {
      const result = await updateOrderStatus(
        currentOrder.id,
        newStatus,
        newRemains === '' ? null : Number(newRemains),
        newStartCount === '' ? null : Number(newStartCount)
      );
      if (result?.success) {
        setIsModalOpen(false);
        (window as any)?.bpToast?.show?.('Order status updated', 'success');
      } else {
        (window as any)?.bpToast?.show?.(result?.error || 'Failed to update order', 'error');
      }
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to update order', 'error');
    } finally {
      setLoading(false);
    }
  };

  const getUsername = (order: Order) => {
    if (Array.isArray(order.users)) return order.users[0]?.username || 'Unknown';
    return order.users?.username || 'Unknown';
  };

  const getUSDCharge = (order: Order) => {
    if (order.charge_usd !== undefined && order.charge_usd !== null && order.charge_usd !== 0) return order.charge_usd;
    if (order.currency === 'USD' || !order.currency) return order.charge || 0;
    const rateData = fxRates.find(r => r.target_currency === order.currency);
    const rate = rateData?.rate || 1;
    const spread = Number(rateData?.spread_pct || 0) / 100;
    return (order.charge || 0) / (rate * (1 + spread));
  };

  const getDisplayCharge = (order: Order) => {
    const chargeInUserCurrency = order.charge || 0;
    const userCurrency = order.currency || 'USD';
    const symbols: Record<string, string> = { NGN: '₦', EUR: '€', GBP: '£' };
    const symbol = symbols[userCurrency] || '';
    return `${symbol}${chargeInUserCurrency.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${userCurrency}`;
  };

  const getAmountInAdminCurrency = (order: Order) => {
    const amountUSD = getUSDCharge(order);
    if (adminCurrency === 'USD') return `$${amountUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const rateData = fxRates.find(r => r.target_currency === adminCurrency);
    const rate = rateData?.rate || 1;
    const spread = Number(rateData?.spread_pct || 0) / 100;
    const amountInCurrency = amountUSD * rate * (1 + spread);
    const symbols: Record<string, string> = { NGN: '₦', EUR: '€', GBP: '£' };
    const symbol = symbols[adminCurrency] || '';
    return `${symbol}${amountInCurrency.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const statCards = [
    {
      label: 'Total Orders',
      value: stats.total.toLocaleString(),
      icon: ShoppingCart,
      color: 'text-foreground',
      bg: 'bg-muted/20',
    },
    {
      label: 'Completed',
      value: stats.completed.toLocaleString(),
      icon: CheckCircle2,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/5',
    },
    {
      label: 'Active',
      value: stats.active.toLocaleString(),
      icon: TrendingUp,
      color: 'text-blue-400',
      bg: 'bg-blue-500/5',
    },
    {
      label: 'Failed / Cancelled',
      value: stats.failed.toLocaleString(),
      icon: AlertCircle,
      color: 'text-red-400',
      bg: 'bg-red-500/5',
    },
  ];

  return (
    <AdminPageShell
      title="Orders"
      subtitle={`${filteredOrders.length} of ${initialOrders.length} orders`}
      actions={
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 bg-card border border-border rounded-lg pl-9 pr-8 text-[13px] font-semibold focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 transition-all outline-none appearance-none cursor-pointer text-muted-foreground hover:text-foreground hover:border-border/80"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="partial">Partial</option>
              <option value="awaiting">Awaiting</option>
              <option value="cancelled">Cancelled</option>
              <option value="failed">Failed</option>
              <option value="refilling">Refilling</option>
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              placeholder="Search orders, users, services..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 w-full sm:w-72 bg-card border border-border rounded-lg pl-9 pr-4 text-[13px] font-medium focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 transition-all outline-none placeholder:text-muted-foreground/50"
            />
          </div>
        </div>
      }
    >
      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map((card) => (
          <div key={card.label} className={`rounded-xl border border-border/60 p-4 flex items-center gap-3.5 ${card.bg}`}>
            <div className={`p-2 rounded-lg bg-card/80 border border-border/40 shrink-0`}>
              <card.icon className={`h-4 w-4 ${card.color}`} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider truncate">{card.label}</p>
              <p className={`text-xl font-black ${card.color} leading-tight mt-0.5`}>{card.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border/60 bg-card/30 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border/60 bg-muted/20 hover:bg-muted/20">
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground h-11 px-5 whitespace-nowrap">Order</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground h-11 px-5 whitespace-nowrap">Service</TableHead>
                {(role === 'owner' || role === 'admin') && (
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground h-11 px-5 whitespace-nowrap">User / Provider</TableHead>
                )}
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground h-11 px-5 whitespace-nowrap">Quantity</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground h-11 px-5 whitespace-nowrap">Charge</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground h-11 px-5 whitespace-nowrap">Status</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground h-11 px-5 whitespace-nowrap text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-16 text-muted-foreground text-[13px]">
                    <div className="flex flex-col items-center gap-3">
                      <ShoppingCart className="h-8 w-8 opacity-20" />
                      <span>No orders found</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredOrders.map((order) => (
                <TableRow key={order.id} className="group border-b border-border/40 hover:bg-muted/10 transition-colors">
                  {/* ID / Date */}
                  <TableCell className="px-5 py-4 whitespace-nowrap">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-mono text-[13px] font-semibold text-foreground/80">
                        #{order.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(order.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                      <span className="text-[10px] text-muted-foreground/50">
                        {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
                      </span>
                    </div>
                  </TableCell>

                  {/* Service */}
                  <TableCell className="px-5 py-4 max-w-[260px]">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[10px] font-mono text-muted-foreground/50 shrink-0">#{order.service_id}</span>
                        <span
                          className="text-[13px] font-semibold text-foreground truncate group-hover:text-blue-400 transition-colors"
                          title={order.services?.name || `Service #${order.service_id}`}
                        >
                          {order.services?.name || 'Unknown Service'}
                        </span>
                      </div>
                      <a
                        href={order.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-[11px] text-blue-500/70 hover:text-blue-400 transition-colors w-fit max-w-[240px] group/link"
                        title={order.link}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="truncate">{order.link}</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-0 group-hover/link:opacity-100 transition-opacity" />
                      </a>
                    </div>
                  </TableCell>

                  {/* User / Provider */}
                  {(role === 'owner' || role === 'admin') && (
                    <TableCell className="px-5 py-4 whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        <span className="text-[13px] font-semibold text-blue-400">@{getUsername(order)}</span>
                        {order.provider_order_id && (
                          <span className="font-mono text-[10px] text-muted-foreground/50">
                            PID: {order.provider_order_id}
                          </span>
                        )}
                        {order.services?.providers?.name && (
                          <span className="text-[11px] text-purple-400/80 font-medium">
                            {order.services.providers.name}
                          </span>
                        )}
                      </div>
                    </TableCell>
                  )}

                  {/* Quantity */}
                  <TableCell className="px-5 py-4 whitespace-nowrap">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[14px] font-bold text-foreground">{order.quantity.toLocaleString()}</span>
                      {order.start_count != null && (
                        <span className="text-[11px] text-muted-foreground">Start: {order.start_count.toLocaleString()}</span>
                      )}
                      {order.remaining != null && (
                        <span className="text-[11px] text-muted-foreground">Left: {order.remaining.toLocaleString()}</span>
                      )}
                    </div>
                  </TableCell>

                  {/* Charge */}
                  <TableCell className="px-5 py-4 whitespace-nowrap">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[14px] font-bold text-emerald-400">{getAmountInAdminCurrency(order)}</span>
                      <span className="text-[11px] text-muted-foreground/60">{getDisplayCharge(order)}</span>
                    </div>
                  </TableCell>

                  {/* Status */}
                  <TableCell className="px-5 py-4 cursor-pointer" onClick={() => handleOpenEdit(order)}>
                    <StatusBadge status={order.status} />
                  </TableCell>

                  {/* Action */}
                  <TableCell className="px-5 py-4 text-right">
                    <Button
                      onClick={() => handleOpenEdit(order)}
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 rounded-lg hover:bg-blue-500/10 hover:text-blue-400 text-muted-foreground transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Footer */}
        {filteredOrders.length > 0 && (
          <div className="px-5 py-3 border-t border-border/40 bg-muted/10 flex items-center justify-between">
            <span className="text-[12px] text-muted-foreground">
              Showing <span className="font-semibold text-foreground">{filteredOrders.length}</span> of <span className="font-semibold text-foreground">{initialOrders.length}</span> orders
            </span>
            <span className="text-[11px] text-muted-foreground/50 font-mono">
              {stats.completed} completed · {stats.active} active · {stats.failed} failed
            </span>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {isModalOpen && (
        <ClientPortal>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-in fade-in duration-200 p-0 sm:p-4"
            onClick={(e) => { if (e.target === e.currentTarget) setIsModalOpen(false); }}
          >
            <div className="bg-card w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl border border-border/60 shadow-2xl animate-in slide-in-from-bottom-4 duration-300 overflow-hidden">
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-border/40">
                <div>
                  <h2 className="text-[15px] font-bold text-foreground">Update Order</h2>
                  {currentOrder && (
                    <p className="text-[12px] text-muted-foreground font-mono mt-0.5">
                      #{currentOrder.id.slice(0, 8).toUpperCase()}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 rounded-lg bg-muted/30 hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-all"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Current status preview */}
              {currentOrder && (
                <div className="px-6 py-3 bg-muted/10 border-b border-border/40 flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[12px] text-muted-foreground">Current status:</span>
                  <StatusBadge status={currentOrder.status} />
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} className="p-6 space-y-5">
                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">New Status</label>
                  <div className="relative">
                    <select
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                      className="w-full h-10 bg-background border border-border rounded-lg px-3.5 pr-9 text-[13px] font-medium focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 transition-all outline-none appearance-none cursor-pointer"
                    >
                      <option value="pending">Pending</option>
                      <option value="processing">Processing</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="partial">Partial</option>
                      <option value="awaiting">Awaiting</option>
                      <option value="cancelled">Cancelled</option>
                      <option value="refilling">Refilling</option>
                      <option value="failed">Failed</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Start Count</label>
                    <input
                      type="number"
                      value={newStartCount}
                      onChange={(e) => setNewStartCount(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full h-10 bg-background border border-border rounded-lg px-3.5 text-[13px] font-medium focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 transition-all outline-none"
                      placeholder="0"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Remains</label>
                    <input
                      type="number"
                      value={newRemains}
                      onChange={(e) => setNewRemains(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full h-10 bg-background border border-border rounded-lg px-3.5 text-[13px] font-medium focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 transition-all outline-none"
                      placeholder="0"
                    />
                  </div>
                </div>

                <div className="flex gap-2.5 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 h-10 rounded-lg text-[13px] font-semibold border border-border/60 hover:bg-muted/40"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="flex-1 h-10 rounded-lg text-[13px] font-bold bg-blue-600 hover:bg-blue-500 text-white transition-all disabled:opacity-50"
                  >
                    {loading ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </ClientPortal>
      )}
    </AdminPageShell>
  );
}
