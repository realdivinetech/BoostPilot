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
import { ExternalLink, Search, Filter, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { TruncatedNotice } from '@/features/admin/components/TruncatedNotice';
import { cn } from '@/lib/shared/utils';

interface Ticket {
  id: string;
  subject: string;
  status: string;
  category: string;
  created_at: string;
  users: { username: string; telegram_id: number };
  ticket_messages?: { count: number }[];
}

interface TicketsClientProps {
  initialTickets: Ticket[];
  /** True when the server capped the fetch — see TruncatedNotice. */
  truncated?: boolean;
}

export default function TicketsClient({ initialTickets, truncated = false }: TicketsClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filteredTickets = initialTickets.filter(ticket => {
    const matchesSearch = 
      ticket.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ticket.users?.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ticket.id.includes(searchQuery);
    
    const matchesStatus = statusFilter === 'all' || ticket.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const stats = {
    open: initialTickets.filter(t => t.status === 'open').length,
    pending: initialTickets.filter(t => t.status === 'pending').length,
    closed: initialTickets.filter(t => t.status === 'closed').length,
  };

  return (
    <AdminPageShell 
      title="Support Tickets" 
      subtitle="Manage user inquiries and issues"
      actions={
        <div className="flex flex-col md:flex-row items-center gap-3 w-full md:w-auto">
          <div className="relative w-full md:w-48">
            <Filter className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <select
              value={statusFilter}
              aria-label="Filter tickets by status"
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full h-12 bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 text-[13px] font-black uppercase tracking-widest focus:ring-2 focus:ring-blue-500/50 transition-all outline-none appearance-none cursor-pointer"
            >
              <option value="all">All Status</option>
              <option value="open">Open</option>
              <option value="pending">Pending</option>
              <option value="closed">Closed</option>
            </select>
          </div>
          <div className="relative w-full md:w-80">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <input
              placeholder="Search tickets, subjects, users..."
              aria-label="Search tickets"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-12 bg-white/5 border border-white/10 rounded-xl pl-12 pr-4 text-[15px] font-medium focus:ring-2 focus:ring-blue-500/50 transition-all outline-none"
            />
          </div>
        </div>
      }
    >
      {truncated && <TruncatedNotice resource="tickets" loaded={initialTickets.length} />}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-blue-500/5 border border-blue-500/10 rounded-2xl p-6 flex items-center justify-between group hover:bg-blue-500/10 transition-all">
          <div className="space-y-1">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-blue-500">Open Tickets</p>
            <p className="text-3xl font-black">{stats.open}</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
            <AlertCircle className="h-6 w-6" />
          </div>
        </div>
        <div className="bg-amber-500/5 border border-amber-500/10 rounded-2xl p-6 flex items-center justify-between group hover:bg-amber-500/10 transition-all">
          <div className="space-y-1">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-500">Pending User</p>
            <p className="text-3xl font-black">{stats.pending}</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
            <Clock className="h-6 w-6" />
          </div>
        </div>
        <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-2xl p-6 flex items-center justify-between group hover:bg-emerald-500/10 transition-all">
          <div className="space-y-1">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-emerald-500">Closed</p>
            <p className="text-3xl font-black">{stats.closed}</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
            <CheckCircle2 className="h-6 w-6" />
          </div>
        </div>
      </div>

      <div className="border border-white/5 rounded-2xl bg-card/50 overflow-hidden backdrop-blur-sm shadow-2xl">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="font-black uppercase text-[12px] tracking-widest py-6 px-6">Ticket</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest py-6 px-6">User</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest hidden lg:table-cell py-6 px-6">Category</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest py-6 px-6">Status</TableHead>
                <TableHead className="font-black uppercase text-[12px] tracking-widest text-right py-6 px-6">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTickets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-20 text-[13px] font-bold text-muted-foreground uppercase tracking-widest">
                    No tickets found
                  </TableCell>
                </TableRow>
              ) : filteredTickets.map((ticket) => (
                <TableRow key={ticket.id} className="group border-white/5 hover:bg-white/[0.02] transition-colors">
                  <TableCell className="py-5 px-6">
                    <div className="flex flex-col gap-1.5">
                      <span className="font-black text-[15px] line-clamp-1 group-hover:text-blue-500 transition-colors">{ticket.subject}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-muted-foreground/60 uppercase">#{ticket.id.slice(0, 8)}</span>
                        <span className="h-1 w-1 rounded-full bg-muted-foreground/20" />
                        <span className="text-[11px] text-muted-foreground/60 font-bold uppercase">{new Date(ticket.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="py-5 px-6">
                    <div className="flex flex-col gap-1">
                      <span className="font-black text-[14px] text-blue-600/90">@{ticket.users?.username || 'Unknown'}</span>
                      <span className="text-[10px] font-mono text-muted-foreground/40 uppercase tracking-widest">ID: {ticket.users?.telegram_id || 'N/A'}</span>
                    </div>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell py-5 px-6">
                    <Badge variant="outline" className="uppercase text-[11px] font-black px-3 py-1 h-7 rounded-lg border-white/10 bg-white/5">
                      {ticket.category}
                    </Badge>
                  </TableCell>
                  <TableCell className="py-5 px-6">
                    <Badge 
                      variant={ticket.status === 'open' ? 'default' : 'secondary'} 
                      className={cn(
                        "uppercase text-[10px] font-black px-3 py-1 h-7 rounded-lg tracking-wider",
                        ticket.status === 'open' && "bg-blue-600 hover:bg-blue-700",
                        ticket.status === 'pending' && "bg-amber-500/10 text-amber-500 border-amber-500/20",
                        ticket.status === 'closed' && "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                      )}
                    >
                      {ticket.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right py-5 px-6">
                    <Button asChild variant="ghost" className="h-11 px-5 gap-2.5 rounded-xl font-black text-[12px] uppercase tracking-widest hover:bg-white/10 transition-all">
                      <Link href={`/admin/tickets/${ticket.id}`}>
                        Manage <ExternalLink className="h-4 w-4" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </AdminPageShell>
  );
}
