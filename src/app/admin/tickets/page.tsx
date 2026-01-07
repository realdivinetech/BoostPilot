import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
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
  let { data: tickets, error } = await supabase
    .from('tickets')
    .select('*, users(username, telegram_id), ticket_messages(count)')
    .order('created_at', { ascending: false });

  if (error && role && role !== 'viewer') {
    const { data: adminTickets } = await createAdminClient()
      .from('tickets')
      .select('*, users(username, telegram_id), ticket_messages(count)')
      .order('created_at', { ascending: false });
    tickets = adminTickets;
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
                  <TableHead className="font-black uppercase text-[15px] tracking-widest whitespace-nowrap py-7 px-8">ID</TableHead>
                  <TableHead className="font-black uppercase text-[15px] tracking-widest whitespace-nowrap py-7 px-8">User</TableHead>
                  <TableHead className="font-black uppercase text-[15px] tracking-widest whitespace-nowrap py-7 px-8">Subject</TableHead>
                  <TableHead className="font-black uppercase text-[15px] tracking-widest whitespace-nowrap hidden sm:table-cell py-7 px-8">Category</TableHead>
                  <TableHead className="font-black uppercase text-[15px] tracking-widest whitespace-nowrap py-7 px-8">Status</TableHead>
                  <TableHead className="font-black uppercase text-[15px] tracking-widest text-right py-7 px-8">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tickets?.map((ticket) => (
                  <TableRow key={ticket.id} className="group hover:bg-white/[0.02] transition-colors">
                    <TableCell className="font-mono text-[15px] text-muted-foreground whitespace-nowrap py-7 px-8">{ticket.id.slice(0, 8)}...</TableCell>
                    <TableCell className="font-bold whitespace-nowrap text-[17px] py-7 px-8">@{ticket.users?.username || 'Unknown'}</TableCell>
                    <TableCell className="py-7 px-8">
                      <div className="flex flex-col min-w-[250px] gap-2">
                        <span className="font-bold line-clamp-1 text-[17px]">{ticket.subject}</span>
                        <span className="text-[15px] text-muted-foreground">{new Date(ticket.created_at).toLocaleString()}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell py-7 px-8">
                      <Badge variant="outline" className="uppercase text-[13px] font-black px-4 py-2 rounded-xl tracking-wider">{ticket.category}</Badge>
                    </TableCell>
                    <TableCell className="py-7 px-8">
                      <Badge variant={ticket.status === 'open' ? 'default' : 'secondary'} className="uppercase text-[13px] font-black px-4 py-2 rounded-xl tracking-wider">
                        {ticket.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right py-7 px-8">
                      <Button asChild variant="ghost" className="h-12 px-7 gap-3 rounded-xl font-black text-[15px] hover:bg-white/10 transition-all">
                        <Link href={`/admin/tickets/${ticket.id}`}>
                          View <ExternalLink className="h-5 w-5" />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {(!tickets || tickets.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-32 text-muted-foreground font-bold text-[18px]">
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
}

