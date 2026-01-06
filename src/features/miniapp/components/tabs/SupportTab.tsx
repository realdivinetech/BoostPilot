'use client';

import React from 'react';
import { LifeBuoy, Plus, MessageSquare, ChevronRight, History, User as UserIcon } from 'lucide-react';
import { Badge } from "@/components/ui/badge";

interface SupportTabProps {
  theme: 'dark' | 'light';
  loading: boolean;
  tickets: any[];
  setShowTicketModal: (show: boolean) => void;
  setSelectedTicket: (ticket: any) => void;
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
  SupportSkeleton: React.ComponentType;
}

export const SupportTab: React.FC<SupportTabProps> = ({
  theme,
  loading,
  tickets,
  setShowTicketModal,
  setSelectedTicket,
  triggerHaptic,
  SupportSkeleton
}) => {
  if (loading) {
    return <SupportSkeleton />;
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between px-1">
        <div className="space-y-1">
          <h2 className={`text-[10px] font-black uppercase tracking-[0.3em] flex items-center gap-2 ${
            theme === 'dark' ? 'text-white/40' : 'text-gray-400'
          }`}>
            <LifeBuoy className="w-3.5 h-3.5" /> Support Center
          </h2>
          <p className={`text-[9px] font-bold uppercase tracking-widest ${
            theme === 'dark' ? 'text-white/20' : 'text-gray-400'
          }`}>Active Tickets: {tickets.length}</p>
        </div>
        <button 
          onClick={() => {
            triggerHaptic('light');
            setShowTicketModal(true);
          }}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-white shadow-xl shadow-blue-600/20 transition-all active:scale-95"
        >
          <Plus className="w-3.5 h-3.5" /> New Ticket
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {tickets.length === 0 ? (
          <div className={`py-20 text-center space-y-4 rounded-[32px] border border-dashed ${
            theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
          }`}>
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
              theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'
            }`}>
              <MessageSquare className={`w-8 h-8 ${theme === 'dark' ? 'text-white/10' : 'text-gray-300'}`} />
            </div>
            <div className="space-y-1">
              <p className={`text-sm font-black uppercase tracking-tight ${
                theme === 'dark' ? 'text-white' : 'text-gray-900'
              }`}>No Tickets Yet</p>
              <p className={`text-[10px] font-bold uppercase tracking-widest ${
                theme === 'dark' ? 'text-white/20' : 'text-gray-400'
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
          (Array.isArray(tickets) ? tickets : []).map(ticket => (
            <div 
              key={ticket.id || Math.random().toString()} 
              onClick={() => {
                triggerHaptic('medium');
                setSelectedTicket(ticket);
              }}
              className={`group p-5 rounded-[32px] transition-all active:scale-[0.98] cursor-pointer border ${
                theme === 'dark' 
                  ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20' 
                  : 'bg-white border-gray-100 hover:bg-gray-50 hover:border-gray-200 shadow-sm'
              }`}
            >
              <div className="flex justify-between items-start mb-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md ${
                      theme === 'dark' ? 'text-blue-400 bg-blue-400/10' : 'text-blue-600 bg-blue-50 border border-blue-100'
                    }`}>{ticket.category}</span>
                    <Badge className={`
                      uppercase text-[8px] font-black tracking-widest px-2 py-0.5 rounded-md
                      ${ticket.status === 'open' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                        ticket.status === 'pending' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' : 
                        theme === 'dark' ? 'bg-white/10 text-white/40 border border-white/10' : 'bg-gray-100 text-gray-500 border border-gray-200'}
                    `}>
                      {ticket.status}
                    </Badge>
                  </div>
                  <h3 className={`font-black text-sm uppercase leading-tight group-hover:text-blue-400 transition-colors line-clamp-1 ${
                    theme === 'dark' ? 'text-white' : 'text-gray-900'
                  }`}>{ticket.subject}</h3>
                </div>
                <div className={`p-2 rounded-xl transition-all group-hover:text-blue-400 group-hover:bg-blue-400/10 ${
                  theme === 'dark' ? 'bg-white/5 text-white/20' : 'bg-gray-100 text-gray-400'
                }`}>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </div>
              
              <div className={`flex items-center justify-between pt-4 border-t ${
                theme === 'dark' ? 'border-white/5' : 'border-gray-100'
              }`}>
                <div className={`flex items-center gap-2 ${theme === 'dark' ? 'text-white/20' : 'text-gray-400'}`}>
                  <History className="w-3 h-3" />
                  <span className="text-[9px] font-black uppercase tracking-widest">{ticket.created_at ? new Date(ticket.created_at).toLocaleDateString() : 'N/A'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    {(ticket.ticket_messages || []).slice(0, 3).map((_, i) => (
                      <div key={i} className={`w-5 h-5 rounded-full border-2 flex items-center justify-center bg-gradient-to-tr from-blue-600 to-purple-600 ${
                        theme === 'dark' ? 'border-[#0A0A0A]' : 'border-white'
                      }`}>
                        <UserIcon className="w-2 h-2 text-white" />
                      </div>
                    ))}
                  </div>
                  <span className={`text-[9px] font-black uppercase tracking-widest ${
                    theme === 'dark' ? 'text-white/40' : 'text-gray-500'
                  }`}>{ticket.ticket_messages?.length || 0} messages</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
