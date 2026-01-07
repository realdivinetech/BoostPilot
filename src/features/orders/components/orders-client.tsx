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
import { Edit, X, Search, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { updateOrderStatus } from '@/features/orders/actions';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { useCurrency } from '@/features/admin/context/CurrencyContext';

interface Order {
  id: string;
  provider_order_id?: string;
  service_id: number;
  link: string;
  quantity: number;
  status: string;
  cost: number;
  charge?: number;
  currency: string;
  start_count?: number;
  remaining?: number;
  created_at: string;
  users?: { username: string; currency: string } | { username: string; currency: string }[];
  service?: {
    name: string;
  };
}

interface FXRate {
  target_currency: string;
  rate: number;
}

interface OrdersClientProps {
  initialOrders: Order[];
  fxRates: FXRate[];
}

export default function OrdersClient({ initialOrders, fxRates }: OrdersClientProps) {
  const { currency: adminCurrency } = useCurrency();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredOrders = initialOrders.filter(o => {
    const username = Array.isArray(o.users) ? o.users[0]?.username : o.users?.username;
    return (username?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
           o.id.includes(searchQuery) ||
           o.link.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const handleOpenEdit = (order: Order) => {
    setCurrentOrder(order);
    setNewStatus(order.status);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrder) return;
    setLoading(true);
    try {
      const result = await updateOrderStatus(currentOrder.id, newStatus);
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

  const getDisplayCharge = (order: Order) => {
    const chargeUSD = order.charge || 0;
    const user = Array.isArray(order.users) ? order.users[0] : order.users;
    const userCurrency = user?.currency || 'USD';

    if (userCurrency === 'USD') return `$${chargeUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const rate = fxRates.find(r => r.target_currency === userCurrency)?.rate || 1;
    const chargeInCurrency = chargeUSD * rate;
    
    // Simple symbol mapping
    const symbols: Record<string, string> = { 'NGN': '₦', 'EUR': '€', 'GBP': '£' };
    const symbol = symbols[userCurrency] || '';
    
    return `${symbol}${chargeInCurrency.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${userCurrency})`;
  };

  const getAmountInAdminCurrency = (amountUSD: number) => {
    if (adminCurrency === 'USD') return `$${amountUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    
    const targetRate = fxRates.find(r => r.target_currency === adminCurrency)?.rate || 1;
    const amountInCurrency = amountUSD * targetRate;
    
    // Simple symbol mapping
    const symbols: Record<string, string> = { 'NGN': '₦', 'EUR': '€', 'GBP': '£' };
    const symbol = symbols[adminCurrency] || '';
    
    return `${symbol}${amountInCurrency.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${adminCurrency})`;
  };

  return (
    <AdminPageShell 
      title="Orders" 
      actions={
        <div className="relative w-full md:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-muted-foreground" />
          <input
            placeholder="Search orders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-11 bg-muted/40 border-none rounded-xl pl-10 pr-4 text-[13px] font-medium focus:ring-2 focus:ring-blue-500/50 transition-all outline-none"
          />
        </div>
      }
    >
      <div className="border rounded-xl bg-card/50 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-12 px-6">ID / Date</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-12 px-6">Service / Link</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-12 px-6">User / Provider</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-12 px-6">Qty / Start</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-12 px-6">Charge / Remains</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest whitespace-nowrap h-12 px-6">Status</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest text-right h-12 px-6">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.map((order) => (
                <TableRow key={order.id} className="group hover:bg-muted/10 transition-colors">
                  <TableCell className="whitespace-nowrap px-6 py-5">
                    <div className="flex flex-col gap-1.5">
                      <span className="font-mono text-[13px] font-bold text-muted-foreground" title={order.id}>
                        {order.id.slice(0, 8)}...
                      </span>
                      <span className="text-[11px] text-muted-foreground/60 uppercase font-black tracking-widest bg-muted/50 px-2 py-0.5 rounded w-fit">
                        {new Date(order.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="px-6 py-5">
                    <div className="flex flex-col max-w-[250px] gap-1.5">
                      <span className="text-[15px] font-black line-clamp-1 text-primary" title={order.service?.name || `Service #${order.service_id}`}>
                        {order.service?.name || `Service #${order.service_id}`}
                      </span>
                      <span className="text-[12px] text-blue-500 font-bold truncate hover:underline cursor-pointer" title={order.link}>
                        {order.link}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-6 py-5">
                    <div className="flex flex-col gap-1.5">
                      <span className="font-black text-[14px] text-blue-600/90">@{getUsername(order)}</span>
                      <span className="text-[11px] text-muted-foreground/60 font-mono uppercase tracking-widest flex items-center gap-1.5">
                        <span className="opacity-40">PID:</span> {order.provider_order_id || '—'}
                      </span>
                    </div>
                  </TableCell>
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
                        {getAmountInAdminCurrency(order.charge || 0)}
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
                  <TableCell className="px-6 py-5">
                    <Badge variant={
                      order.status === 'completed' ? 'default' : 
                      order.status === 'processing' ? 'secondary' : 
                      order.status === 'in_progress' ? 'secondary' : 
                      order.status === 'pending' ? 'outline' : 
                      order.status === 'partial' ? 'secondary' : 
                      order.status === 'refilling' ? 'secondary' : 
                      order.status === 'cancelled' ? 'destructive' : 
                      order.status === 'failed' ? 'destructive' : 'outline'
                    } className="uppercase text-[11px] font-black px-2.5 py-1 h-7 tracking-tighter shadow-sm">
                      {order.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right px-6 py-5">
                    <div className="flex justify-end gap-1.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <Button onClick={() => handleOpenEdit(order)} variant="ghost" size="icon" className="h-9 w-9 rounded-lg hover:bg-blue-500/10 hover:text-blue-500">
                        <Edit className="h-4.5 w-4.5" />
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
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-background w-full h-full sm:h-auto sm:max-h-[95vh] sm:max-w-[360px] sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden border-none sm:border border-white/10 animate-in slide-in-from-bottom-4 duration-300">
            <div className="flex justify-between items-center p-5 sm:p-6 border-b border-white/5 bg-muted/30">
              <div>
                <h2 className="text-lg font-black uppercase tracking-tight">Update Status</h2>
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">Order identification & control</p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)} 
                className="p-2 hover:bg-white/10 rounded-full transition-all active:scale-90"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-6">
              <div className="space-y-2">
                <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">Status</label>
                <div className="relative">
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full h-11 bg-muted/50 border-none rounded-xl px-4 text-[13px] font-medium focus:ring-2 focus:ring-blue-500/50 transition-all outline-none appearance-none"
                  >
                    <option value="pending">Pending</option>
                    <option value="processing">Processing</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="partial">Partial</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="refilling">Refilling</option>
                    <option value="failed">Failed</option>
                  </select>
                </div>
              </div>
              <div className="pt-2 flex gap-2">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setIsModalOpen(false)} 
                  className="flex-1 h-11 rounded-xl font-black uppercase tracking-widest text-[11px]"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading} 
                  className="flex-1 h-11 px-6 rounded-xl font-black uppercase tracking-widest text-[11px] shadow-lg shadow-blue-600/20"
                >
                  {loading ? 'Updating...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminPageShell>
  );
}
