import { createClient } from '@/lib/supabase/server';
import { Badge } from "@/components/ui/badge"

export const dynamic = 'force-dynamic';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getAdminContext, canAccess } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { MessageSquare, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import AdminPageShell from '@/features/admin/components/AdminPageShell';

export default async function TicketsPage() {
  try {
    const supabase = createClient();
    const { user, role } = await getAdminContext();
    if (!user || !canAccess(role, 'tickets')) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-4">
          <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
          <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
        </div>
      );
    }
    // Fetch tickets with username and message count
    const { data: tickets, error } = await supabase
      .from('tickets')
      .select('*, users(username), ticket_messages(count)')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Database error fetching tickets:', error);
      throw error;
    }

    return (
      <AdminPageShell 
        title="Support Tickets" 
        subtitle="Manage user inquiries and issues"
      >
        <div className="border rounded-xl bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">ID</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">User</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Subject</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap hidden sm:table-cell">Category</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest whitespace-nowrap">Status</TableHead>
                  <TableHead className="font-black uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tickets?.map((ticket) => (
                  <TableRow key={ticket.id} className="group">
                    <TableCell className="font-mono text-[10px] text-muted-foreground whitespace-nowrap">{ticket.id.slice(0, 8)}...</TableCell>
                    <TableCell className="font-bold whitespace-nowrap">@{ticket.users?.username || 'Unknown'}</TableCell>
                    <TableCell>
                      <div className="flex flex-col min-w-[200px]">
                        <span className="font-medium line-clamp-1">{ticket.subject}</span>
                        <span className="text-[10px] text-muted-foreground">{new Date(ticket.created_at).toLocaleString()}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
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
      </AdminPageShell>
    );
  } catch (error) {
    console.error('Failed to render TicketsPage:', error);
    return (
      <div className="container mx-auto py-10">
        <div className="bg-destructive/10 border border-destructive/20 p-6 rounded-2xl text-center max-w-lg mx-auto">
          <h1 className="text-xl font-black text-destructive uppercase tracking-tight mb-2">Error Loading Tickets</h1>
          <p className="text-sm text-muted-foreground mb-4">Something went wrong while loading the tickets list.</p>
          <a 
            href="/admin/tickets"
            className="inline-block px-4 py-2 bg-destructive text-white rounded-xl text-xs font-black uppercase tracking-widest"
          >
            Retry
          </a>
        </div>
      </div>
    );
  }
}

