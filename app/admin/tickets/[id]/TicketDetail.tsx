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

import { replyToTicket, updateTicketStatus } from '@/app/admin/tickets/actions';

export default function TicketDetail({ ticket }: { ticket: Ticket }) {
  const [reply, setReply] = useState('');
  const [status, setStatus] = useState(ticket.status);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  const handleStatusChange = async (newStatus: string) => {
    setStatus(newStatus);
    try {
      await updateTicketStatus(ticket.id, newStatus);
      router.refresh();
    } catch (error: any) {
      alert(error.message || 'Failed to update status');
      setStatus(ticket.status);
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
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-4">
        <Button asChild variant="ghost" size="icon">
          <Link href="/admin/tickets">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl font-black uppercase tracking-tight">{ticket.subject}</h1>
            <Badge variant={status === 'open' ? 'default' : 'secondary'} className="uppercase text-[10px] font-black">
              {status}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground uppercase tracking-widest font-bold">
            {ticket.category} • User: @{ticket.users?.username || 'unknown'} ({ticket.users?.telegram_id})
          </p>
        </div>
        <select
          value={status}
          onChange={(e) => handleStatusChange(e.target.value)}
          className="bg-background border rounded-md px-3 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        >
          <option value="open">Open</option>
          <option value="pending">Pending</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      <div className="border rounded-2xl bg-card overflow-hidden flex flex-col min-h-[500px]">
        <div className="flex-1 p-6 space-y-6 overflow-y-auto max-h-[600px]">
          {ticket.ticket_messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.sender === 'admin' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] space-y-1 ${msg.sender === 'admin' ? 'items-end' : 'items-start'} flex flex-col`}>
                <div className="flex items-center gap-2 px-1">
                  {msg.sender === 'admin' ? (
                    <>
                      <span className="text-[10px] font-black uppercase text-blue-500 tracking-widest">Support Agent</span>
                      <Shield className="h-3 w-3 text-blue-500" />
                    </>
                  ) : (
                    <>
                      <User className="h-3 w-3 text-muted-foreground" />
                      <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">User</span>
                    </>
                  )}
                </div>
                <div className={`p-4 rounded-2xl text-sm leading-relaxed ${
                  msg.sender === 'admin' 
                    ? 'bg-blue-600 text-white rounded-tr-none shadow-lg shadow-blue-600/10' 
                    : 'bg-muted text-foreground rounded-tl-none'
                }`}>
                  {msg.message}
                </div>
                <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest px-1">
                  {new Date(msg.created_at).toLocaleString()}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="p-6 border-t bg-muted/30">
          <form onSubmit={handleReply} className="space-y-4">
            <Textarea
              placeholder="Type your reply here..."
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              className="min-h-[100px] bg-background resize-none"
            />
            <div className="flex justify-end">
              <Button type="submit" disabled={isSubmitting || !reply.trim()} className="gap-2 px-6">
                {isSubmitting ? 'Sending...' : (
                  <>
                    <Send className="h-4 w-4" /> Send Reply
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
