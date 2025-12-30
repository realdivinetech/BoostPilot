import { createClient } from '@/utils/supabase/server';
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getAdminContext, canAccess } from '@/utils/auth';

export default async function TicketsPage() {
  const supabase = createClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'tickets')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }
  // Fetch tickets with username
  // Note: Assuming RLS allows this service role client to see all
  const { data: tickets } = await supabase
    .from('tickets')
    .select('*, users(username)')
    .order('created_at', { ascending: false });

  return (
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">Support Tickets</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ID</TableHead>
            <TableHead>User</TableHead>
            <TableHead>Subject</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tickets?.map((ticket) => (
            <TableRow key={ticket.id}>
              <TableCell className="font-mono text-xs">{ticket.id.slice(0, 8)}...</TableCell>
              <TableCell>{ticket.users?.username || 'Unknown'}</TableCell>
              <TableCell>{ticket.subject}</TableCell>
              <TableCell>
                <Badge variant={ticket.status === 'open' ? 'default' : 'secondary'}>
                  {ticket.status}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge variant="outline">{ticket.priority}</Badge>
              </TableCell>
              <TableCell>{new Date(ticket.created_at).toLocaleDateString()}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
