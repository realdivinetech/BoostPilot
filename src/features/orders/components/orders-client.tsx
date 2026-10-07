'use client';

import { useState } from 'react';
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
import { Edit, X, Search, ChevronDown, RefreshCw, Undo, ArrowUpCircle } from 'lucide-react';
import { updateOrderStatus, resubmitOrder } from '@/features/orders/actions';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { TruncatedNotice } from '@/features/admin/components/TruncatedNotice';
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
  service?: {
    name: string;
  };
  services?: {
    name: string;
    providers?: {
      name: string;
    }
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
  /** True when the server capped the fetch — see TruncatedNotice. */
  truncated?: boolean;
}

export default function OrdersClient({ initialOrders, fxRates, role, truncated = false }: OrdersClientProps) {
  const { currency: adminCurrency } = useCurrency();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [newStartCount, setNewStartCount] = useState<number | ''>('');
  const [newRemains, setNewRemains] = useState<number | ''>('');
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filteredOrders = initialOrders.filter(o => {
    const username = Array.isArray(o.users) ? o.users[0]?.username : o.users?.username;
    const serviceName = o.services?.name || o.service?.name || '';
    const matchesSearch = (username?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
           o.id.includes(searchQuery) ||
           (o.service_id && String(o.service_id).includes(searchQuery)) ||
           (serviceName.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
           o.link.toLowerCase().includes(searchQuery.toLowerCase());
    
    const statusValue = o.status.toLowerCase();
    const normalizedFilter = statusFilter === 'completed' ? 'completed' : statusFilter.toLowerCase();
    const matchesStatus = statusFilter === 'all' || statusValue === normalizedFilter;
    
    return matchesSearch && matchesStatus;
  });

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
    // 1. If charge_usd is explicitly set, use it (canonical)
    if (order.charge_usd !== undefined && order.charge_usd !== null && order.charge_usd !== 0) {
      return order.charge_usd;
    }

    // 2. If currency is USD, use charge
    if (order.currency === 'USD' || !order.currency) {
      return order.charge || 0;
    }

    // 3. If currency is something else, convert charge back to USD using spread-adjusted rate
    const rateData = fxRates.find(r => r.target_currency === order.currency);
    const rate = rateData?.rate || 1;
    const spread = Number(rateData?.spread_pct || 0) / 100;
    return (order.charge || 0) / (rate * (1 + spread));
  };

  const getDisplayCharge = (order: Order) => {
    const chargeInUserCurrency = order.charge || 0;
    const userCurrency = order.currency || 'USD';

    // Simple symbol mapping
    const symbols: Record<string, string> = { 'NGN': '₦', 'EUR': '€', 'GBP': '£' };
    const symbol = symbols[userCurrency] || '';
    
    return `${symbol}${chargeInUserCurrency.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${userCurrency})`;
  };

  const getAmountInAdminCurrency = (order: Order) => {
    const amountUSD = getUSDCharge(order);
    if (adminCurrency === 'USD') return `$${amountUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    
    const rateData = fxRates.find(r => r.target_currency === adminCurrency);
    const rate = rateData?.rate || 1;
    const spread = Number(rateData?.spread_pct || 0) / 100;
    const amountInCurrency = amountUSD * rate * (1 + spread);
    
    // Simple symbol mapping
    const symbols: Record<string, string> = { 'NGN': '₦', 'EUR': '€', 'GBP': '£' };
    const symbol = symbols[adminCurrency] || '';
    
    return `${symbol}${amountInCurrency.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${adminCurrency})`;
  };
  const handleResubmit = async (id: string) => {
    if (!confirm('Are you sure you want to resubmit this order? This will reset status to pending and clear provider ID.')) return;
    setLoading(true);
    try {
      const result = await resubmitOrder(id);
      if (result?.success) {
        (window as any)?.bpToast?.show?.('Order resubmitted', 'success');
      } else {
        (window as any)?.bpToast?.show?.(result?.error || 'Failed to resubmit', 'error');
      }
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to resubmit', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickStatus = async (id: string, status: string) => {
    setLoading(true);
    try {
      const result = await updateOrderStatus(id, status);
      if (result?.success) {
        (window as any)?.bpToast?.show?.(`Status updated to ${status}`, 'success');
      } else {
        (window as any)?.bpToast?.show?.(result?.error || 'Failed to update status', 'error');
      }
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to update status', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminPageShell 
      title="Orders" 
      subtitle="Track and manage user orders and provider status."
      showStats={false}
      actions={
        <div className="flex flex-col md:flex-row items-center gap-3 w-full md:w-auto">
          <div className="relative w-full md:w-56">
            <select
                aria-label="Filter order status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full h-12 bg-muted/50 border border-border rounded-xl px-4 text-[11px] font-black uppercase tracking-widest focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none appearance-none cursor-pointer text-muted-foreground hover:text-foreground"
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
            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
              <ChevronDown size={16} />
            </div>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground transition-colors group-focus-within:text-primary" />
            <input
              placeholder="Search orders, IDs, users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-12 bg-muted/50 border border-border rounded-xl pl-12 pr-4 text-[15px] font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none placeholder:text-muted-foreground/20"
            />
          </div>
        </div>
      }
    >
      {truncated && <TruncatedNotice resource="orders" loaded={initialOrders.length} />}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium">Showing {filteredOrders.length} of {initialOrders.length} orders</p>
        <p className="text-sm text-muted-foreground">Admin currency: {adminCurrency}</p>
      </div>
      <div className="border rounded-xl bg-card/50 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-12 px-6">ID / Date</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-12 px-6">Service / Details</TableHead>
                {(role === 'owner' || role === 'admin') && (
                  <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-12 px-6">User / Provider</TableHead>
                )}
                <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-12 px-6">Qty / Start</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-12 px-6">Charge / Remains</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-12 px-6">Status</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest text-right h-12 px-6">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No orders found. Try changing search or status filter.
                  </TableCell>
                </TableRow>
              )}
              {filteredOrders.map((order) => (
                <TableRow key={order.id} className="group hover:bg-muted/10 transition-colors">
                  <TableCell className="whitespace-nowrap px-6 py-5">
                    <div className="flex flex-col gap-1.5">
                      <span className="font-mono text-[13px] font-bold text-muted-foreground" title={order.id}>
                        #{order.id.slice(0, 8)}
                      </span>
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] text-muted-foreground font-black uppercase tracking-tight">
                          {new Date(order.created_at).toLocaleDateString()}
                        </span>
                        <span className="text-[10px] text-muted-foreground/50 font-bold">
                          {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-6 py-5">
                    <div className="flex flex-col gap-1.5">
                      {(() => {
                        const serviceName = order.services?.name || order.service?.name || '';
                        return (
                          <span className="text-[14px] font-black text-primary group-hover:text-blue-500 transition-colors" title={serviceName || `Service #${order.service_id}`}>
                            <span className="opacity-40 mr-1.5 font-mono text-[11px]">#{order.service_id}</span>
                            {serviceName || 'Unknown Service'}
                          </span>
                        );
                      })()}
                      <a 
                        href={order.link} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-[12px] text-blue-500 font-bold hover:underline cursor-pointer w-fit break-all line-clamp-1" 
                        title={order.link}
                      >
                        {order.link}
                      </a>
                    </div>
                  </TableCell>
                  {(role === 'owner' || role === 'admin') && (
                    <TableCell className="whitespace-nowrap px-6 py-5">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-black text-[14px] text-blue-600/90">@{getUsername(order)}</span>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[11px] text-muted-foreground/60 font-mono uppercase tracking-widest flex items-center gap-1.5">
                            <span className="opacity-40">PID:</span> {order.provider_order_id || '—'}
                          </span>
                          {order.services?.providers?.name && (
                            <span className="text-[11px] text-purple-600/90 font-black uppercase tracking-widest">
                              {order.services.providers.name}
                            </span>
                          )}
                        </div>
                      </div>
                    </TableCell>
                  )}
                  <TableCell className="whitespace-nowrap px-6 py-5">
                    <div className="flex flex-col gap-1.5">
                      <span className="font-black text-[14px]">{order.quantity.toLocaleString()}</span>
                      <span className="text-[11px] text-muted-foreground/60 uppercase font-black tracking-widest">
                        Start: {order.start_count ?? '—'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-6 py-5">
                    <div className="flex flex-col gap-1.5">
                      <span className="font-black text-[14px] text-green-600 dark:text-green-400">
                        {getAmountInAdminCurrency(order)}
                      </span>
                      <div className="flex flex-col opacity-60">
                        <span className="text-[11px] text-muted-foreground uppercase font-black tracking-widest">
                          {getDisplayCharge(order)}
                        </span>
                        <span className="text-[11px] text-muted-foreground uppercase font-black tracking-widest">
                          Remains: {order.remaining ?? '—'}
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell 
                    className="px-6 py-5 cursor-pointer group/status"
                    onClick={() => handleOpenEdit(order)}
                  >
                    <div className="flex flex-col gap-1.5">
                      <Badge variant={
                        order.status === 'completed' ? 'default' : 
                        ['processing', 'in_progress', 'refilling', 'partial'].includes(order.status) ? 'secondary' : 
                        order.status === 'pending' ? 'outline' : 
                        ['cancelled', 'failed'].includes(order.status) ? 'destructive' : 'outline'
                      } className={`uppercase text-[10px] font-black px-2.5 py-1 h-6 tracking-tighter shadow-sm border-none transition-all group-hover/status:scale-105 group-hover/status:ring-2 group-hover/status:ring-blue-500/50 ${
                        order.status === 'completed' ? 'bg-emerald-500 hover:bg-emerald-600' :
                        order.status === 'pending' ? 'border border-muted-foreground/20' :
                        ['processing', 'in_progress', 'refilling', 'partial'].includes(order.status) ? 'bg-blue-500/10 text-blue-500 hover:bg-blue-500/20' : ''
                      }`}>
                        {order.status}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="text-right px-6 py-5">
                    <div className="flex justify-end gap-1.5 opacity-0 group-hover:opacity-100 transition-all duration-500 translate-x-2 group-hover:translate-x-0">
                      {(order.status === 'failed' || order.status === 'cancelled') && (
                        <Button 
                          onClick={() => handleResubmit(order.id)} 
                          variant="ghost" 
                          size="icon" 
                          title="Resubmit Order"
                          className="h-9 w-9 rounded-xl hover:bg-emerald-500/10 hover:text-emerald-500 transition-all active:scale-90"
                        >
                          <ArrowUpCircle className="h-5 w-5" />
                        </Button>
                      )}
                      {order.status !== 'refunded' && order.status !== 'cancelled' && (
                        <Button 
                          onClick={() => handleQuickStatus(order.id, 'refunded')} 
                          variant="ghost" 
                          size="icon" 
                          title="Quick Refund"
                          className="h-9 w-9 rounded-xl hover:bg-amber-500/10 hover:text-amber-500 transition-all active:scale-90"
                        >
                          <Undo className="h-5 w-5" />
                        </Button>
                      )}
                      <Button onClick={() => handleOpenEdit(order)} variant="ghost" size="icon" title="Edit Order" className="h-9 w-9 rounded-xl hover:bg-primary/10 hover:text-primary transition-all active:scale-90">
                        <Edit className="h-5 w-5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {isModalOpen && (
        <ClientPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-background w-full h-full sm:h-auto sm:max-h-[95vh] sm:max-w-lg sm:rounded-[2rem] shadow-2xl flex flex-col overflow-hidden border-none sm:border border-border animate-in slide-in-from-bottom-12 duration-500">
            <div className="flex justify-between items-center p-6 sm:p-8 border-b border-border bg-muted/20">
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Edit className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-foreground">Edit Order</h2>
                    <p className="text-[12px] sm:text-[13px] font-bold text-muted-foreground uppercase tracking-widest">
                      #{currentOrder?.id.slice(0, 8)}
                    </p>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)} 
                aria-label="Close edit order"
                className="p-2.5 bg-muted/50 hover:bg-muted rounded-xl transition-all active:scale-90 border border-border"
              >
                <X size={20} className="text-muted-foreground" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-8 custom-scrollbar">
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-6">
                  <div className="space-y-2.5">
                    <label htmlFor="order-status" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Status</label>
                    <div className="relative group">
                      <select
                        id="order-status"
                        aria-label="Order status"
                        value={newStatus}
                        onChange={(e) => setNewStatus(e.target.value)}
                        className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[14px] font-bold text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none appearance-none cursor-pointer"
                      >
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
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                        <ChevronDown size={16} />
                      </div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2.5">
                      <label htmlFor="order-start-count" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Start Count</label>
                      <input
                        id="order-start-count"
                        type="number"
                        value={newStartCount}
                        onChange={(e) => setNewStartCount(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[14px] font-mono font-bold transition-all outline-none focus:ring-2 focus:ring-primary/20"
                        placeholder="e.g. 100"
                      />
                    </div>

                    <div className="space-y-2.5">
                      <label htmlFor="order-remains" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Remains</label>
                      <input
                        id="order-remains"
                        type="number"
                        value={newRemains}
                        onChange={(e) => setNewRemains(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full h-12 bg-muted/30 border border-border rounded-xl px-4 text-[14px] font-mono font-bold transition-all outline-none focus:ring-2 focus:ring-primary/20"
                        placeholder="e.g. 50"
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-border space-y-3">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/40 ml-1">Quick Actions</label>
                    <div className="grid grid-cols-2 gap-3">
                      <Button 
                        type="button" 
                        variant="outline"
                        onClick={() => {
                          setNewStatus('refunded');
                          (window as any)?.bpToast?.show?.('Status set to Refunded. Save to confirm.', 'info');
                        }}
                        className="h-12 rounded-xl font-black uppercase tracking-widest text-[10px] border-amber-500/20 bg-amber-500/5 text-amber-500 hover:bg-amber-500/10"
                      >
                        <Undo className="w-4 h-4 mr-2" /> Full Refund
                      </Button>
                      <Button 
                        type="button" 
                        variant="outline"
                        onClick={() => {
                          setNewStatus('pending');
                          (window as any)?.bpToast?.show?.('Resetting to Pending. Save to confirm.', 'info');
                        }}
                        className="h-12 rounded-xl font-black uppercase tracking-widest text-[10px] border-emerald-500/20 bg-emerald-500/5 text-emerald-500 hover:bg-emerald-500/10"
                      >
                        <RefreshCw className="w-4 h-4 mr-2" /> Resubmit
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="pt-6 flex gap-4">
                  <Button 
                    type="button"
                    variant="outline" 
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 h-12 rounded-xl font-black uppercase tracking-widest text-[11px] border border-border hover:bg-muted transition-all active:scale-95"
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit"
                    disabled={loading}
                    className="flex-[2] h-12 rounded-xl font-black uppercase tracking-widest text-[11px] bg-primary hover:opacity-90 text-primary-foreground shadow-lg shadow-primary/20 transition-all active:scale-95"
                  >
                    {loading ? <RefreshCw className="w-4 h-4 animate-spin mr-2" /> : null}
                    {loading ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
          </div>
        </ClientPortal>
      )}
    </AdminPageShell>
  );
}
