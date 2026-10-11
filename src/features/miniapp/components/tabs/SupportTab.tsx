'use client';

import React from 'react';
import { LifeBuoy, Plus, MessageSquare, ChevronRight, History, User as UserIcon, X, Send, Bell } from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { useModalDismiss } from '@/lib/shared/use-modal-dismiss';

interface SupportTabProps {
  theme: 'dark' | 'light';
  loading: boolean;
  tickets: any[];
  setShowTicketModal: (show: boolean) => void;
  setSelectedTicket: (ticket: any) => void;
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
  SupportSkeleton: React.ComponentType;
  selectedTicket: any | null;
  replyMessage: string;
  setReplyMessage: (msg: string) => void;
  handleSendReply: (e: React.FormEvent) => void;
  isSendingReply: boolean;
  showTicketModal: boolean;
  ticketFormData: { subject: string; category: string; message: string };
  setTicketFormData: (data: any) => void;
  handleCreateTicket: (e: React.FormEvent) => void;
  isCreatingTicket: boolean;
}

export const SupportTab: React.FC<SupportTabProps> = ({
  theme,
  loading,
  tickets,
  setShowTicketModal,
  setSelectedTicket,
  triggerHaptic,
  SupportSkeleton,
  selectedTicket,
  replyMessage,
  setReplyMessage,
  handleSendReply,
  isSendingReply,
  showTicketModal,
  ticketFormData,
  setTicketFormData,
  handleCreateTicket,
  isCreatingTicket
}) => {
  const createTicketRef = useModalDismiss<HTMLDivElement>(showTicketModal, () => {
    setShowTicketModal(false);
    triggerHaptic('light');
  });
  const ticketDetailRef = useModalDismiss<HTMLDivElement>(Boolean(selectedTicket), () => {
    setSelectedTicket(null);
    triggerHaptic('light');
  });

  if (loading) {
    return <SupportSkeleton />;
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between px-1">
        <div className="space-y-1">
          <h2 className={`text-[11px] font-black uppercase tracking-[0.3em] flex items-center gap-2 ${
            theme === 'dark' ? 'text-white/40' : 'text-gray-400'
          }`}>
            <LifeBuoy className="w-3.5 h-3.5" /> Support Center
          </h2>
          <p className={`text-[11px] font-bold uppercase tracking-widest ${
            theme === 'dark' ? 'text-white/60' : 'text-gray-400'
          }`}>Active Tickets: {tickets.length}</p>
        </div>
          <button 
          onClick={() => {
            triggerHaptic('light');
            setShowTicketModal(true);
          }}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest text-white shadow-xl shadow-blue-600/20 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" /> New Ticket
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {tickets.length === 0 ? (
          <div className={`py-20 text-center space-y-4 rounded-xl border border-dashed ${
            theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
          }`}>
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
              theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'
            }`}>
              <MessageSquare className={`w-8 h-8 ${theme === 'dark' ? 'text-white/60' : 'text-gray-300'}`} />
            </div>
            <div className="space-y-1">
              <p className={`text-sm font-black uppercase tracking-tight ${
                theme === 'dark' ? 'text-white' : 'text-gray-900'
              }`}>No Tickets Yet</p>
              <p className={`text-[11px] font-bold uppercase tracking-widest ${
                theme === 'dark' ? 'text-white/60' : 'text-gray-400'
              }`}>Need help? We&apos;re here for you.</p>
            </div>
            <button 
              onClick={() => setShowTicketModal(true)}
              className="text-xs font-black text-blue-400 uppercase tracking-widest hover:underline"
            >
              Create Your First Ticket
            </button>
          </div>
        ) : (
          (Array.isArray(tickets) ? tickets : []).map((ticket, idx) => (
            <div 
              key={ticket.id || `ticket-${idx}`} 
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                e.currentTarget.click();
              }}
              onClick={() => {
                triggerHaptic('medium');
                setSelectedTicket(ticket);
              }}
              className={`group p-5 rounded-xl transition-all active:scale-[0.98] cursor-pointer border ${
                theme === 'dark' 
                  ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20' 
                  : 'bg-white border-gray-100 hover:bg-gray-50 hover:border-gray-200 shadow-sm'
              }`}
            >
              <div className="flex justify-between items-start mb-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                      theme === 'dark' ? 'text-blue-400 bg-blue-400/10' : 'text-blue-600 bg-blue-50 border border-blue-100'
                    }`}>{ticket.category}</span>
                    <Badge className={`
                      uppercase text-[10px] font-black tracking-widest px-2 py-0.5 rounded-full
                      ${ticket.status === 'open' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                        ticket.status === 'pending' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' : 
                        theme === 'dark' ? 'bg-white/10 text-white/40 border border-white/10' : 'bg-gray-100 text-gray-500 border border-gray-200'}
                    `}>
                      {ticket.status}
                    </Badge>
                  </div>
                  <h3 className={`font-black text-sm uppercase leading-tight group-hover:text-blue-400 transition-colors ${
                    theme === 'dark' ? 'text-white' : 'text-gray-900'
                  }`}>{ticket.subject}</h3>
                </div>
                <div className={`p-2 rounded-xl transition-all group-hover:text-blue-400 group-hover:bg-blue-400/10 ${
                  theme === 'dark' ? 'bg-white/5 text-white/60' : 'bg-gray-100 text-gray-400'
                }`}>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </div>
              
              <div className={`flex items-center justify-between pt-4 border-t ${
                theme === 'dark' ? 'border-white/5' : 'border-gray-100'
              }`}>
                <div className={`flex items-center gap-2 ${theme === 'dark' ? 'text-white/60' : 'text-gray-400'}`}>
                  <History className="w-3 h-3" />
                  <span className="text-[11px] font-black uppercase tracking-widest">{ticket.created_at ? new Date(ticket.created_at).toLocaleDateString() : 'N/A'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    {(ticket.ticket_messages || []).slice(0, 3).map((_: unknown, i: number) => (
                      <div key={i} className={`w-5 h-5 rounded-full border-2 flex items-center justify-center bg-gradient-to-tr from-blue-600 to-purple-600 ${
                        theme === 'dark' ? 'border-[#0A0A0A]' : 'border-white'
                      }`}>
                        <UserIcon className="w-2 h-2 text-white" />
                      </div>
                    ))}
                  </div>
                  <span className={`text-[11px] font-black uppercase tracking-widest ${
                    theme === 'dark' ? 'text-white/40' : 'text-gray-500'
                  }`}>{ticket.ticket_messages?.length || 0} messages</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Ticket Modal */}
      {showTicketModal && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center">
          <div 
            className={`absolute inset-0 backdrop-blur-md animate-in fade-in duration-300 ${
              theme === 'dark' ? 'bg-[#050505]/80' : 'bg-gray-900/40'
            }`} 
            onClick={() => {
              setShowTicketModal(false);
              triggerHaptic('light');
            }}
          ></div>
          <div ref={createTicketRef} className={`relative w-full max-w-lg border-t rounded-t-xl p-8 pb-12 flex flex-col animate-in slide-in-from-bottom duration-500 shadow-2xl ${
            theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-200'
          }`}>
            <div className={`w-12 h-1.5 rounded-full mx-auto mb-8 ${
              theme === 'dark' ? 'bg-white/10' : 'bg-gray-200'
            }`}></div>
            
            <div className="flex justify-between items-start mb-8">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className={`text-[11px] font-black uppercase tracking-[0.2em] px-2.5 py-1 ${
                    theme === 'dark' ? 'text-blue-400 border-blue-500/20' : 'text-blue-600 border-blue-200 bg-blue-50/50'
                  }`}>
                    Support Request
                  </Badge>
                </div>
                <h2 className={`text-2xl sm:text-3xl font-black leading-tight tracking-tight uppercase ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>Create Ticket</h2>
                <p className={`text-[11px] font-bold uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/60' : 'text-gray-400'
                }`}>Our team typically responds within 2-4 hours</p>
              </div>
              <button 
                type="button"
                aria-label="Close create ticket form"
                onClick={() => {
                  setShowTicketModal(false);
                  triggerHaptic('light');
                }} 
                className={`relative p-3 rounded-2xl transition-all active:scale-90 before:absolute before:-inset-1.5 before:content-[''] ${
                  theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-white/40' : 'bg-gray-100 hover:bg-gray-200 text-gray-500'
                }`}
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-6">
              <div className="space-y-3">
                <label htmlFor="ticket-subject" className={`text-[11px] font-black uppercase tracking-[0.3em] px-1 flex items-center gap-2 ${
                  theme === 'dark' ? 'text-white/60' : 'text-gray-400'
                }`}>
                  <MessageSquare className="w-3.5 h-3.5" /> Subject
                </label>
                <input
                  id="ticket-subject"
                  required
                  type="text"
                  placeholder="E.G. ORDER #12345 NOT DELIVERED"
                  className={`w-full px-6 py-5 rounded-xl text-base font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all uppercase ${
                    theme === 'dark' 
                      ? 'bg-white/5 border-white/10 text-white placeholder:text-white/30' 
                      : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-200 shadow-sm'
                  }`}
                  value={ticketFormData.subject}
                  onChange={(e) => setTicketFormData({ ...ticketFormData, subject: e.target.value })}
                />
              </div>

              <div className="space-y-3">
                <label className={`text-[11px] font-black uppercase tracking-[0.3em] px-1 flex items-center gap-2 ${
                  theme === 'dark' ? 'text-white/60' : 'text-gray-400'
                }`}>
                  <LifeBuoy className="w-3.5 h-3.5" /> Category
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {['general', 'order', 'payment', 'service'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={ticketFormData.category === cat}
                      onClick={() => {
                        setTicketFormData({ ...ticketFormData, category: cat });
                        triggerHaptic('selection');
                      }}
                      className={`py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest border transition-all ${
                        ticketFormData.category === cat 
                          ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20' 
                          : theme === 'dark'
                            ? 'bg-white/5 border-white/10 text-white/40 hover:bg-white/10'
                            : 'bg-white border-gray-200 text-gray-400 hover:bg-gray-50 shadow-sm'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <label htmlFor="ticket-message" className={`text-[11px] font-black uppercase tracking-[0.3em] px-1 flex items-center gap-2 ${
                  theme === 'dark' ? 'text-white/60' : 'text-gray-400'
                }`}>
                  <MessageSquare className="w-3.5 h-3.5" /> Message
                </label>
                <textarea
                  id="ticket-message"
                  required
                  rows={4}
                  placeholder="DESCRIBE YOUR ISSUE IN DETAIL..."
                  className={`w-full px-6 py-5 rounded-xl text-base font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all resize-none uppercase ${
                    theme === 'dark' 
                      ? 'bg-white/5 border-white/10 text-white placeholder:text-white/30' 
                      : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-200 shadow-sm'
                  }`}
                  value={ticketFormData.message}
                  onChange={(e) => setTicketFormData({ ...ticketFormData, message: e.target.value })}
                />
              </div>

              <button
                type="submit"
                disabled={isCreatingTicket}
                onClick={() => triggerHaptic('success')}
                className="w-full py-6 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black uppercase tracking-[0.3em] rounded-2xl shadow-2xl shadow-blue-600/30 border border-white/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100"
              >
                {isCreatingTicket ? (
                  <div className="flex items-center justify-center gap-3">
                    <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                    <span className="text-sm">Submitting...</span>
                  </div>
                ) : (
                  <span className="text-sm">Initialize Ticket</span>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Ticket Detail Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center">
          <div 
            className={`absolute inset-0 backdrop-blur-md animate-in fade-in duration-300 ${
              theme === 'dark' ? 'bg-[#050505]/80' : 'bg-gray-900/40'
            }`} 
            onClick={() => {
              setSelectedTicket(null);
              triggerHaptic('light');
            }}
          ></div>
          <div ref={ticketDetailRef} className={`relative w-full max-w-lg border-t rounded-t-xl flex flex-col animate-in slide-in-from-bottom duration-500 shadow-2xl max-h-[95vh] ${
            theme === 'dark' ? 'bg-[#0A0A0A] border-white/10' : 'bg-white border-gray-200'
          }`}>
            <div className={`w-12 h-1.5 rounded-full mx-auto my-4 flex-shrink-0 ${
              theme === 'dark' ? 'bg-white/10' : 'bg-gray-200'
            }`}></div>
            
            <div className={`p-6 sm:p-8 border-b flex justify-between items-center ${
              theme === 'dark' ? 'border-white/5' : 'border-gray-100'
            }`}>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                    theme === 'dark' ? 'text-blue-400 bg-blue-400/10' : 'text-blue-600 bg-blue-50'
                  }`}>{selectedTicket.category}</span>
                  <Badge className={`
                    uppercase text-[10px] font-black tracking-widest px-2 py-0.5 rounded-full
                    ${selectedTicket.status === 'open' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                      selectedTicket.status === 'pending' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' : 
                      theme === 'dark' ? 'bg-white/10 text-white/40 border border-white/10' : 'bg-gray-100 text-gray-400 border border-gray-200'}
                  `}>
                    {selectedTicket.status}
                  </Badge>
                </div>
                <h3 className={`text-lg font-black uppercase tracking-tight leading-tight ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>{selectedTicket.subject}</h3>
              </div>
              <button 
                type="button"
                aria-label="Close ticket"
                onClick={() => {
                  triggerHaptic('light');
                  setSelectedTicket(null);
                }}
                className={`relative p-3 rounded-2xl transition-all active:scale-90 before:absolute before:-inset-1.5 before:content-[''] ${
                  theme === 'dark' ? 'bg-white/5 hover:bg-white/10 text-white/40' : 'bg-gray-100 hover:bg-gray-200 text-gray-500'
                }`}
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 no-scrollbar">
              {(selectedTicket.ticket_messages || []).map((msg: any) => (
                <div key={msg.id} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className={`max-w-[85%] p-5 rounded-xl text-xs font-bold leading-relaxed uppercase tracking-tight ${
                    msg.sender === 'user' 
                      ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-tr-none shadow-lg shadow-blue-600/10' 
                      : theme === 'dark'
                        ? 'bg-white/5 text-white/60 border border-white/10 rounded-tl-none'
                        : 'bg-gray-50 text-gray-600 border border-gray-200 rounded-tl-none'
                  }`}>
                    {msg.message}
                  </div>
                  <div className="flex items-center gap-2 mt-2 px-1">
                    {msg.sender === 'admin' && (
                      <div className="w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center">
                        <UserIcon className="w-2 h-2 text-white" />
                      </div>
                    )}
                    <span className={`text-[10px] font-black uppercase tracking-widest ${
                      theme === 'dark' ? 'text-white/60' : 'text-gray-400'
                    }`}>
                      {msg.sender === 'admin' ? 'Support Agent' : 'You'} • {msg.created_at ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className={`p-6 sm:p-8 border-t ${
              theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-gray-50 border-gray-200 shadow-lg'
            }`}>
              <form onSubmit={handleSendReply} className="space-y-4">
                <div className="relative">
                  <textarea
                    aria-label="Ticket reply"
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder="Type your reply..."
                    className={`w-full px-5 py-4 rounded-2xl text-base font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all resize-none uppercase ${
                      theme === 'dark' 
                        ? 'bg-white/5 border border-white/10 text-white placeholder:text-white/60' 
                        : 'bg-white border border-gray-200 text-gray-900 placeholder:text-gray-300 shadow-sm'
                    }`}
                    rows={2}
                  />
                  <button
                    type="submit"
                    aria-label="Send reply"
                    disabled={isSendingReply || !replyMessage.trim()}
                    className="absolute right-3 bottom-3 p-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-all active:scale-90 disabled:opacity-50"
                  >
                    {isSendingReply ? <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <Send className="w-5 h-5" />}
                  </button>
                </div>
                <div className="flex items-center justify-between px-1">
                  <div className={`flex items-center gap-2 ${theme === 'dark' ? 'text-white/60' : 'text-gray-300'}`}>
                    <Bell className="w-3 h-3" />
                    <span className="text-[10px] font-black uppercase tracking-[0.2em]">Bot notifications enabled</span>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
