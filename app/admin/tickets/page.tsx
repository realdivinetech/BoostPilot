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
import { Button } from '@/components/ui/button';
import { MessageSquare, ExternalLink } from 'lucide-react';
import Link from 'next/link';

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
  // Fetch tickets with username and message count
  const { data: tickets } = await supabase
    .from('tickets')
    .select('*, users(username), ticket_messages(count)')
    .order('created_at', { ascending: false });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black uppercase tracking-tight">Support Tickets</h1>
        <p className="text-sm text-muted-foreground font-bold uppercase tracking-widest text-blue-500">Manage user inquiries and issues</p>
      </div>

      <div className="border rounded-xl bg-card overflow-hidden">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="font-black uppercase text-[10px] tracking-widest">ID</TableHead>
              <TableHead className="font-black uppercase text-[10px] tracking-widest">User</TableHead>
              <TableHead className="font-black uppercase text-[10px] tracking-widest">Subject</TableHead>
              <TableHead className="font-black uppercase text-[10px] tracking-widest">Category</TableHead>
              <TableHead className="font-black uppercase text-[10px] tracking-widest">Status</TableHead>
              <TableHead className="font-black uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tickets?.map((ticket) => (
              <TableRow key={ticket.id} className="group">
                <TableCell className="font-mono text-[10px] text-muted-foreground">{ticket.id.slice(0, 8)}...</TableCell>
                <TableCell className="font-bold">@{ticket.users?.username || 'Unknown'}</TableCell>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-medium">{ticket.subject}</span>
                    <span className="text-[10px] text-muted-foreground">{new Date(ticket.created_at).toLocaleString()}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="uppercase text-[9px] font-black">{ticket.category}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={ticket.status === 'open' ? 'default' : 'secondary'} className="uppercase text-[9px] font-black">
                    {ticket.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button asChild size="sm" variant="ghost" className="gap-2">
                    <Link href={`/admin/tickets/${ticket.id}`}>
                      View <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {(!tickets || tickets.length === 0) && (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                  No tickets found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

