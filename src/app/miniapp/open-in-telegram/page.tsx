'use client';

import React from 'react';
import { Send, ExternalLink, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function OpenInTelegramPage() {
  const botUsername = 'boost_pilotbot'; // Fallback if env is not available on client
  const botLink = `https://t.me/${botUsername}`;

  return (
    <div className="min-h-screen bg-[#0F172A] flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full space-y-8 animate-in fade-in zoom-in duration-700">
        {/* Telegram Logo / Icon */}
        <div className="relative mx-auto w-24 h-24">
          <div className="absolute inset-0 bg-blue-500/20 blur-3xl rounded-full animate-pulse"></div>
          <div className="relative w-full h-full bg-blue-600 rounded-[2.5rem] flex items-center justify-center shadow-2xl shadow-blue-500/20">
            <Send className="w-12 h-12 text-white -mr-1 -mt-1" />
          </div>
        </div>

        {/* Text Content */}
        <div className="space-y-4">
          <h1 className="text-3xl font-black text-white uppercase tracking-tight leading-none">
            Open via <span className="text-blue-400">Telegram</span>
          </h1>
          <p className="text-slate-400 text-sm leading-relaxed font-medium">
            For security and verification purposes, this application must be accessed directly through our Telegram Bot.
          </p>
        </div>

        {/* Action Button */}
        <div className="pt-4">
          <Button 
            asChild
            className="w-full h-16 bg-blue-600 hover:bg-blue-500 text-white rounded-[1.5rem] font-black text-sm uppercase tracking-widest shadow-xl shadow-blue-600/20 transition-all active:scale-[0.98] group"
          >
            <a href={botLink} target="_blank" rel="noopener noreferrer">
              Launch in Bot
              <ExternalLink className="w-4 h-4 ml-2 opacity-50 group-hover:opacity-100 transition-opacity" />
            </a>
          </Button>
          
          <div className="mt-8 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
            <MessageSquare className="w-3 h-3" />
            <span>Official Mini App Environment</span>
          </div>
        </div>
      </div>
    </div>
  );
}
