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
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" className="hidden sm:flex h-11 px-5 rounded-xl text-[12px] font-black uppercase tracking-widest border-white/10 hover:bg-white/5">
            <Link href="/admin/tickets">
              <ArrowLeft className="h-4.5 w-4.5 mr-2" /> Back
            </Link>
          </Button>
          <select
            value={status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="h-11 bg-white/5 border border-white/10 rounded-xl px-4 text-[13px] font-black uppercase tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all cursor-pointer"
          >
            <option value="open">Open</option>
            <option value="pending">Pending</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      }
    >
      <div className="flex flex-col gap-6 max-w-5xl mx-auto">
        <div className="border rounded-2xl bg-card overflow-hidden flex flex-col min-h-[400px] md:min-h-[550px] shadow-2xl shadow-black/20">
          <div className="flex-1 p-4 md:p-8 space-y-8 overflow-y-auto max-h-[600px] scrollbar-thin scrollbar-thumb-white/10">
            {ticket.ticket_messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.sender === 'admin' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[90%] md:max-w-[80%] space-y-2 ${msg.sender === 'admin' ? 'items-end' : 'items-start'} flex flex-col`}>
                  <div className="flex items-center gap-2 px-1">
                    {msg.sender === 'admin' ? (
                      <>
                        <span className="text-[10px] font-black uppercase text-blue-500 tracking-widest">Support Agent</span>
                        <Shield className="h-3.5 w-3.5 text-blue-500" />
                      </>
                    ) : (
                      <>
                        <User className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">User</span>
                      </>
                    )}
                    <span className="text-[10px] text-muted-foreground/60 font-bold uppercase tracking-tight">{new Date(msg.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
                  </div>
                  <div className={`rounded-2xl px-5 py-3.5 text-[15px] leading-relaxed shadow-lg ${
                    msg.sender === 'admin' 
                      ? 'bg-blue-600 text-white rounded-tr-none shadow-blue-500/20' 
                      : 'bg-muted/50 text-foreground rounded-tl-none border border-white/5'
                  }`}>
                    {msg.message}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 md:p-8 bg-muted/30 border-t border-white/5">
            <form onSubmit={handleReply} className="space-y-4">
              <Textarea
                placeholder="Type your reply here..."
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                className="min-h-[120px] bg-background/50 border-white/10 focus-visible:ring-2 focus-visible:ring-blue-500/50 text-[15px] rounded-xl p-4 resize-none"
              />
              <div className="flex justify-end">
                <Button type="submit" disabled={isSubmitting || !reply.trim()} className="gap-3 h-12 px-8 rounded-xl bg-blue-600 hover:bg-blue-700 font-black uppercase tracking-widest text-[12px] shadow-xl shadow-blue-600/30 transition-all active:scale-[0.98]">
                  <Send className="h-4.5 w-4.5" /> Send Reply
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AdminPageShell>
  );
}
