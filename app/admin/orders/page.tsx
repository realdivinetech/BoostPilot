import { createClient } from '@/utils/supabase/server';
import { getAdminContext, canAccess } from '@/utils/auth';
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export default async function OrdersPage() {
  const supabase = createClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'orders')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }
  
  // Join with users to get username? Supabase JS joins are tricky with simple select strings if not using foreign keys explicitly or views.
  // We can select `*, users(username)` if RLS and FK allow.
  const { data: orders } = await supabase
    .from('orders')
    .select('*, users(username)')
    .order('created_at', { ascending: false });

  return (
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">Orders</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Order ID</TableHead>
            <TableHead>User</TableHead>
            <TableHead>Service ID</TableHead>
            <TableHead>Link</TableHead>
            <TableHead>Quantity</TableHead>
            <TableHead>Cost</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders?.map((order) => (
            <TableRow key={order.id}>
              <TableCell className="font-mono text-xs">{order.id.slice(0, 8)}...</TableCell>
              <TableCell>
                {Array.isArray((order as any).users)
                  ? (order as any).users[0]?.username || 'Unknown'
                  : (order as any).users?.username || 'Unknown'}
              </TableCell>
              <TableCell>{order.service_id}</TableCell>
              <TableCell className="max-w-[200px] truncate">{order.link}</TableCell>
              <TableCell>{order.quantity}</TableCell>
              <TableCell>{order.currency} {order.cost}</TableCell>
              <TableCell>
                <Badge variant={
                    order.status === 'complete' ? 'default' : 
                    order.status === 'processing' ? 'secondary' : 
                    order.status === 'failed' ? 'destructive' : 'outline'
                }>
                  {order.status}
                </Badge>
              </TableCell>
              <TableCell>{new Date(order.created_at).toLocaleDateString()}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
