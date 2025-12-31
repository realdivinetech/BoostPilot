import { X, ExternalLink } from 'lucide-react';
import Link from 'next/link';

export default function AccessDenied() {
  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center p-8 text-center">
      <div className="max-w-xs w-full space-y-8 animate-in fade-in zoom-in duration-500">
        {/* Error Icon */}
        <div className="relative mx-auto w-24 h-24">
          <div className="absolute inset-0 bg-red-500/20 blur-3xl rounded-full"></div>
          <div className="relative w-full h-full bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center">
            <X className="w-12 h-12 text-red-500" />
          </div>
        </div>

        {/* Text Content */}
        <div className="space-y-3">
          <h1 className="text-2xl font-black text-white uppercase tracking-tight">Access Denied</h1>
          <p className="text-white/40 text-sm leading-relaxed">
            Please open this app through the official <span className="text-white font-bold">BoostPilot</span> Telegram Bot to continue.
          </p>
        </div>

        {/* Bot Handle */}
        <div className="p-4 bg-white/5 border border-white/10 rounded-2xl space-y-1">
          <p className="text-[10px] font-black text-white/20 uppercase tracking-widest">Official Bot</p>
          <p className="text-lg font-bold text-white tracking-tight">@boost_pilotbot</p>
        </div>

        {/* Action Button */}
        <Link 
          href="https://t.me/boost_pilotbot" 
          className="flex items-center justify-center gap-2 w-full py-4 bg-white text-black rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-white/90 transition-all active:scale-[0.98]"
        >
          Open in Telegram
          <ExternalLink className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
