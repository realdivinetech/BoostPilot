'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, Send, User, Shield } from 'lucide-react';
import Link from 'next/link';

interface Message {
  id: string;
  sender: 'user' | 'admin';
  message: string;
  created_at: string;
}

interface Ticket {
  id: string;
  subject: string;
  status: string;
  category: string;
  created_at: string;
  users: { username: string; telegram_id: number };
  ticket_messages: Message[];
}

import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { replyToTicket, updateTicketStatus } from '@/features/tickets/actions';

export default function TicketDetail({ ticket }: { ticket: Ticket }) {
  const [reply, setReply] = useState('');
  const [status, setStatus] = useState(ticket.status);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  const handleStatusChange = async (newStatus: string) => {
    const prevStatus = status;
    setStatus(newStatus);
    try {
      const result = await updateTicketStatus(ticket.id, newStatus);
      if (result?.success) {
        (window as any)?.bpToast?.show?.('Ticket status updated', 'success');
        router.refresh();
      } else {
        (window as any)?.bpToast?.show?.(result?.error || 'Failed to update status', 'error');
        setStatus(prevStatus);
      }
    } catch (error: any) {
      (window as any)?.bpToast?.show?.(error.message || 'Failed to update status', 'error');
      setStatus(prevStatus);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim()) return;

    setIsSubmitting(true);
    try {
      await replyToTicket(ticket.id, reply);
      setReply('');
      router.refresh();
    } catch (error: any) {
      alert(error.message || 'Failed to send reply');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminPageShell
      title={ticket.subject}
      subtitle={`${ticket.category} • @${ticket.users?.username || 'unknown'} (${ticket.users?.telegram_id})`}
      actions={
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm" className="hidden sm:flex h-8 px-3 rounded-lg text-[9px] font-black uppercase tracking-widest">
            <Link href="/admin/tickets">
              <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back
            </Link>
          </Button>
          <select
            value={status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="h-8 bg-background border rounded-lg px-2 text-[10px] font-black uppercase tracking-widest focus:outline-none focus:ring-1 focus:ring-blue-500/50"
          >
            <option value="open">Open</option>
            <option value="pending">Pending</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      }
    >
      <div className="flex flex-col gap-4 max-w-4xl mx-auto">
        <div className="border rounded-xl bg-card overflow-hidden flex flex-col min-h-[350px] md:min-h-[450px]">
          <div className="flex-1 p-3 md:p-5 space-y-5 overflow-y-auto max-h-[500px]">
            {ticket.ticket_messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.sender === 'admin' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[90%] md:max-w-[80%] space-y-1 ${msg.sender === 'admin' ? 'items-end' : 'items-start'} flex flex-col`}>
                  <div className="flex items-center gap-1.5 px-1">
                    {msg.sender === 'admin' ? (
                      <>
                        <span className="text-[7px] font-black uppercase text-blue-500 tracking-widest">Support Agent</span>
                        <Shield className="h-2.5 w-2.5 text-blue-500" />
                      </>
                    ) : (
                      <>
                        <User className="h-2.5 w-2.5 text-muted-foreground" />
                        <span className="text-[7px] font-black uppercase text-muted-foreground tracking-widest">User</span>
                      </>
                    )}
                    <span className="text-[7px] text-muted-foreground/60 font-bold uppercase tracking-tight">{new Date(msg.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
                  </div>
                  <div className={`rounded-xl px-3 py-1.5 text-[12px] leading-relaxed ${
                    msg.sender === 'admin' 
                      ? 'bg-blue-600 text-white rounded-tr-none shadow-sm shadow-blue-500/20' 
                      : 'bg-muted/50 text-foreground rounded-tl-none'
                  }`}>
                    {msg.message}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 md:p-5 bg-muted/30 border-t">
            <form onSubmit={handleReply} className="space-y-3">
              <Textarea
                placeholder="Type your reply here..."
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                className="min-h-[80px] bg-background border-none ring-1 ring-border/50 focus-visible:ring-1 focus-visible:ring-blue-500/50 text-[12px] rounded-lg"
              />
              <div className="flex justify-end">
                <Button type="submit" disabled={isSubmitting || !reply.trim()} className="gap-2 h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 font-black uppercase tracking-widest text-[10px] shadow-lg shadow-blue-600/20 transition-all active:scale-[0.98]">
                  <Send className="h-3.5 w-3.5" /> Send Reply
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AdminPageShell>
  );
}
