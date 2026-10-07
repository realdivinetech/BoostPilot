'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, Send, User, Shield, CheckCircle2, MessageSquare } from 'lucide-react';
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

const CANNED_REPLIES = [
  { label: 'Wait 24-48h', text: 'We have checked your order and it is currently being processed by the provider. Please allow 24-48 hours for completion.' },
  { label: 'Partial/Refund', text: 'Your order was partially completed. The remaining balance for the uncompleted portion has been automatically refunded to your account.' },
  { label: 'Cancelled/Refund', text: 'Your order has been cancelled and a full refund has been issued to your account balance.' },
  { label: 'Refilling', text: 'We have initiated a refill for your order. It should start within the next few hours.' },
];

export default function TicketDetail({ ticket }: { ticket: Ticket }) {
  const [reply, setReply] = useState('');
  const [status, setStatus] = useState(ticket.status);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isStatusUpdating, setIsStatusUpdating] = useState(false);
  const router = useRouter();

  const handleStatusChange = async (newStatus: string) => {
    if (isStatusUpdating || newStatus === status) return;
    const prevStatus = status;
    setStatus(newStatus);
    setIsStatusUpdating(true);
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
    } finally {
      setIsStatusUpdating(false);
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
      (window as any)?.bpToast?.show?.(error.message || 'Failed to send reply', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const applyCanned = (text: string) => {
    setReply(text);
  };

  return (
    <AdminPageShell
      title={ticket.subject}
      subtitle={`${ticket.category} • @${ticket.users?.username || 'unknown'} (${ticket.users?.telegram_id})`}
      actions={
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" className="hidden sm:flex h-11 px-5 rounded-xl text-[12px] font-black uppercase tracking-widest border-white/10 hover:bg-white/5">
            <Link href="/admin/tickets">
              <ArrowLeft className="h-4 w-4 mr-2" /> Back
            </Link>
          </Button>
          
          <div className="flex items-center bg-white/5 border border-white/10 rounded-xl px-2">
             <select
              value={status}
              aria-label="Ticket status"
              disabled={isStatusUpdating}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="h-10 bg-transparent text-[12px] font-black uppercase tracking-widest focus:outline-none cursor-pointer pr-2"
            >
              <option value="open">Open</option>
              <option value="pending">Pending</option>
              <option value="closed">Closed</option>
            </select>
            {status !== 'closed' && (
              <Button 
                onClick={() => handleStatusChange('closed')}
                variant="ghost" 
                size="sm" 
                disabled={isStatusUpdating}
                className="h-8 px-3 rounded-lg bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 font-black text-[10px] uppercase"
              >
                <CheckCircle2 className="h-3 w-3 mr-1.5" /> Close
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="flex flex-col lg:flex-row gap-8 max-w-7xl mx-auto">
        <div className="flex-1 space-y-6">
          <div className="border border-white/5 rounded-[2rem] bg-card/30 overflow-hidden flex flex-col min-h-[500px] md:min-h-[600px] shadow-2xl backdrop-blur-md">
            <div className="flex-1 p-6 md:p-10 space-y-10 overflow-y-auto max-h-[650px] scrollbar-thin scrollbar-thumb-white/10">
              {ticket.ticket_messages.length === 0 && (
                <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center gap-3 text-muted-foreground">
                  <MessageSquare className="h-10 w-10 opacity-20" />
                  <p className="text-[12px] font-black uppercase tracking-widest">No messages yet</p>
                  <p className="text-[13px] font-medium opacity-60 max-w-xs">Start the conversation by sending the first reply below.</p>
                </div>
              )}
              {ticket.ticket_messages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.sender === 'admin' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] md:max-w-[75%] space-y-3 ${msg.sender === 'admin' ? 'items-end' : 'items-start'} flex flex-col`}>
                    <div className="flex items-center gap-3 px-2">
                      {msg.sender === 'admin' ? (
                        <>
                          <span className="text-[10px] font-black uppercase text-blue-500 tracking-[0.2em]">Support Agent</span>
                          <Shield className="h-3.5 w-3.5 text-blue-500/50" />
                        </>
                      ) : (
                        <>
                          <User className="h-3.5 w-3.5 text-muted-foreground/50" />
                          <span className="text-[10px] font-black uppercase text-muted-foreground tracking-[0.2em]">@{ticket.users?.username}</span>
                        </>
                      )}
                      <span className="text-[10px] text-muted-foreground/30 font-bold uppercase tracking-tight">
                        {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className={`rounded-3xl px-6 py-4 text-[15px] leading-relaxed shadow-xl transition-all hover:scale-[1.01] ${
                      msg.sender === 'admin' 
                        ? 'bg-blue-600 text-white rounded-tr-none shadow-blue-600/20' 
                        : 'bg-white/5 text-foreground rounded-tl-none border border-white/10'
                    }`}>
                      {msg.message}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-6 md:p-10 bg-white/[0.02] border-t border-white/5 space-y-6">
              {/* Canned Replies */}
              <div className="flex flex-wrap gap-2">
                <span className="w-full text-[10px] font-black uppercase tracking-widest text-muted-foreground/40 mb-1 ml-1 flex items-center gap-2">
                  <MessageSquare className="h-3 w-3" /> Quick Templates
                </span>
                {CANNED_REPLIES.map((c) => (
                  <button
                    key={c.label}
                    onClick={() => applyCanned(c.text)}
                    className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 hover:border-white/10 text-[11px] font-bold text-muted-foreground hover:text-white transition-all active:scale-95"
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleReply} className="space-y-4">
                <div className="relative group">
                  <Textarea
                    placeholder="Type your reply here..."
                    aria-label="Reply message"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    className="min-h-[140px] bg-white/[0.03] border-white/10 focus-visible:ring-2 focus-visible:ring-blue-500/50 text-[15px] rounded-[1.5rem] p-6 resize-none transition-all"
                  />
                  <div className="absolute bottom-4 right-4">
                    <Button 
                      type="submit" 
                      disabled={isSubmitting || !reply.trim()} 
                      className="gap-3 h-12 px-8 rounded-xl bg-blue-600 hover:bg-blue-700 font-black uppercase tracking-widest text-[12px] shadow-xl shadow-blue-600/30 transition-all active:scale-[0.98]"
                    >
                      {isSubmitting ? (
                        <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Send className="h-4.5 w-4.5" />
                      )}
                      Send Reply
                    </Button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Sidebar info */}
        <div className="w-full lg:w-80 space-y-6">
          <div className="border border-white/5 rounded-[2rem] bg-card/30 p-8 space-y-6 backdrop-blur-md">
            <h3 className="text-[12px] font-black uppercase tracking-[0.2em] text-muted-foreground">User Profile</h3>
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500">
                  <User className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-black text-[16px]">@{ticket.users?.username}</p>
                  <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">ID: {ticket.users?.telegram_id}</p>
                </div>
              </div>
              <Button asChild variant="outline" className="w-full h-11 rounded-xl border-white/10 text-[11px] font-black uppercase tracking-widest">
                <Link href={`/admin/users?search=${ticket.users?.username}`}>
                  View User Profile
                </Link>
              </Button>
            </div>
          </div>

          <div className="border border-white/5 rounded-[2rem] bg-card/30 p-8 space-y-6 backdrop-blur-md">
             <h3 className="text-[12px] font-black uppercase tracking-[0.2em] text-muted-foreground">Ticket Info</h3>
             <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Created</span>
                  <span className="text-[12px] font-bold">{new Date(ticket.created_at).toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Category</span>
                  <Badge variant="outline" className="text-[10px] font-black uppercase px-2 h-6 border-white/10">{ticket.category}</Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Messages</span>
                  <span className="text-[12px] font-bold">{ticket.ticket_messages.length}</span>
                </div>
             </div>
          </div>
        </div>
      </div>
    </AdminPageShell>
  );
}
