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
  users?: { username: string } | { username: string }[];
  service?: {
    name: string;
  };
}

interface OrdersClientProps {
  initialOrders: Order[];
}

export default function OrdersClient({ initialOrders }: OrdersClientProps) {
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

  return (
    <AdminPageShell 
      title="Orders" 
      actions={
        <div className="relative w-full md:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            placeholder="Search orders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-muted/50 border-none rounded-xl pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
          />
        </div>
      }
    >
      <div className="border rounded-xl bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">ID / Date</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Service / Link</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">User / Provider</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Qty / Start</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Charge / Remains</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Status</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.map((order) => (
                <TableRow key={order.id} className="group">
                  <TableCell className="whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="font-mono text-[10px] text-muted-foreground" title={order.id}>
                        {order.id.slice(0, 8)}...
                      </span>
                      <span className="text-[9px] text-muted-foreground/60 uppercase font-black tracking-widest">
                        {new Date(order.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col max-w-[200px]">
                      <span className="text-xs font-bold line-clamp-1" title={order.service?.name || `Service #${order.service_id}`}>
                        {order.service?.name || `Service #${order.service_id}`}
                      </span>
                      <span className="text-[10px] text-blue-500 font-medium truncate" title={order.link}>
                        {order.link}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="font-bold text-xs text-blue-600">@{getUsername(order)}</span>
                      <span className="text-[9px] text-muted-foreground font-mono uppercase tracking-widest">
                        PID: {order.provider_order_id || '—'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="font-bold text-xs">{order.quantity.toLocaleString()}</span>
                      <span className="text-[9px] text-muted-foreground uppercase font-black tracking-widest">
                        Start: {order.start_count ?? '—'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="font-bold text-xs text-green-600">
                        {order.currency} {order.charge?.toFixed(2) || order.cost.toFixed(2)}
                      </span>
                      <span className="text-[9px] text-muted-foreground uppercase font-black tracking-widest">
                        Remains: {order.remaining ?? '—'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={
                      order.status === 'completed' ? 'default' : 
                      order.status === 'processing' ? 'secondary' : 
                      order.status === 'in_progress' ? 'secondary' : 
                      order.status === 'pending' ? 'outline' : 
                      order.status === 'partial' ? 'secondary' : 
                      order.status === 'refilling' ? 'secondary' : 
                      order.status === 'cancelled' ? 'destructive' : 
                      order.status === 'failed' ? 'destructive' : 'outline'
                    } className="uppercase text-[9px] font-black">
                      {order.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <Button onClick={() => handleOpenEdit(order)} variant="ghost" size="icon" className="h-8 w-8">
                        <Edit className="h-4 w-4" />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="bg-background rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border">
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-black uppercase tracking-tight">Update Status</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-accent rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full h-11 bg-muted/50 border-none rounded-xl px-4 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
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
              <div className="pt-2">
                <Button type="submit" className="w-full h-12 rounded-xl font-black uppercase tracking-widest" disabled={loading}>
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
