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
        <div className="relative w-full md:w-56">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            placeholder="Search orders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 bg-muted/40 border-none rounded-md pl-9 pr-3 text-[11px] focus:ring-1 focus:ring-blue-500/50 transition-all outline-none"
          />
        </div>
      }
    >
      <div className="border rounded-lg bg-card/50 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <TableHead className="font-bold uppercase text-[11px] tracking-widest whitespace-nowrap h-10">ID / Date</TableHead>
                <TableHead className="font-bold uppercase text-[11px] tracking-widest whitespace-nowrap h-10">Service / Link</TableHead>
                <TableHead className="font-bold uppercase text-[11px] tracking-widest whitespace-nowrap h-10">User / Provider</TableHead>
                <TableHead className="font-bold uppercase text-[11px] tracking-widest whitespace-nowrap h-10">Qty / Start</TableHead>
                <TableHead className="font-bold uppercase text-[11px] tracking-widest whitespace-nowrap h-10">Charge / Remains</TableHead>
                <TableHead className="font-bold uppercase text-[11px] tracking-widest whitespace-nowrap h-10">Status</TableHead>
                <TableHead className="font-bold uppercase text-[11px] tracking-widest text-right h-10">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.map((order) => (
                <TableRow key={order.id} className="group hover:bg-muted/10">
                  <TableCell className="whitespace-nowrap py-3">
                    <div className="flex flex-col">
                      <span className="font-mono text-[11px] text-muted-foreground" title={order.id}>
                        {order.id.slice(0, 8)}...
                      </span>
                      <span className="text-[10px] text-muted-foreground/60 uppercase font-black tracking-widest">
                        {new Date(order.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="py-3">
                    <div className="flex flex-col max-w-[200px]">
                      <span className="text-[12px] font-bold line-clamp-1" title={order.service?.name || `Service #${order.service_id}`}>
                        {order.service?.name || `Service #${order.service_id}`}
                      </span>
                      <span className="text-[10px] text-blue-500/80 font-medium truncate" title={order.link}>
                        {order.link}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap py-3">
                    <div className="flex flex-col">
                      <span className="font-bold text-[11px] text-blue-600/80">@{getUsername(order)}</span>
                      <span className="text-[10px] text-muted-foreground/50 font-mono uppercase tracking-widest">
                        PID: {order.provider_order_id || '—'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap py-3">
                    <div className="flex flex-col">
                      <span className="font-bold text-[11px]">{order.quantity.toLocaleString()}</span>
                      <span className="text-[10px] text-muted-foreground/50 uppercase font-black tracking-widest">
                        Start: {order.start_count ?? '—'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap py-3">
                    <div className="flex flex-col">
                      <span className="font-bold text-[11px] text-green-600/80">
                        {getAmountInAdminCurrency(order.charge || 0)}
                      </span>
                      <span className="text-[9px] text-muted-foreground/50 uppercase font-black tracking-widest">
                        {getDisplayCharge(order)}
                      </span>
                      <span className="text-[9px] text-muted-foreground/50 uppercase font-black tracking-widest">
                        Remains: {order.remaining ?? '—'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="py-3">
                    <Badge variant={
                      order.status === 'completed' ? 'default' : 
                      order.status === 'processing' ? 'secondary' : 
                      order.status === 'in_progress' ? 'secondary' : 
                      order.status === 'pending' ? 'outline' : 
                      order.status === 'partial' ? 'secondary' : 
                      order.status === 'refilling' ? 'secondary' : 
                      order.status === 'cancelled' ? 'destructive' : 
                      order.status === 'failed' ? 'destructive' : 'outline'
                    } className="uppercase text-[10px] font-black px-1.5 py-0.5 h-5 tracking-tighter">
                      {order.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right py-1.5">
                    <div className="flex justify-end gap-0.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <Button onClick={() => handleOpenEdit(order)} variant="ghost" size="icon" className="h-5 w-5">
                        <Edit className="h-2.5 w-2.5" />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="bg-background rounded-xl shadow-2xl w-full max-w-[320px] overflow-hidden border border-white/5">
            <div className="flex justify-between items-center p-3.5 border-b bg-muted/30">
              <h2 className="text-sm font-black uppercase tracking-tight">Update Status</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-1 hover:bg-accent rounded-full transition-colors">
                <X size={14} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
              <div className="space-y-1">
                <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full h-8 bg-muted/50 border border-white/5 rounded-md px-3 text-[11px] focus:ring-1 focus:ring-blue-500/50 transition-all outline-none appearance-none"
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
              <div className="pt-0.5">
                <Button type="submit" className="w-full h-8 rounded-md font-black uppercase tracking-widest text-[9px]" disabled={loading}>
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
