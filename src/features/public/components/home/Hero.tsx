import { siteConfig } from "@/config/site";
import { Zap, ChevronRight, Play, Shield, Star } from "lucide-react";
import Link from "next/link";

export function Hero() {
  return (
    <section className="relative pt-32 pb-20 md:pt-48 md:pb-32 overflow-hidden">
      {/* Background Gradients */}
      <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-blue-600/20 blur-[150px] rounded-full -z-10 animate-pulse"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-600/20 blur-[150px] rounded-full -z-10"></div>
      <div className="absolute top-[20%] right-[10%] w-[30%] h-[40%] bg-pink-600/10 blur-[120px] rounded-full -z-10"></div>
      <div className="absolute bottom-[20%] left-[10%] w-[40%] h-[30%] bg-cyan-600/10 blur-[120px] rounded-full -z-10"></div>
      
      <div className="container mx-auto px-6">
        <div className="max-w-5xl mx-auto text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white/5 border border-white/10 mb-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse shadow-[0_0_10px_rgba(59,130,246,0.5)]"></div>
            <span className="text-[11px] font-black text-white/80 uppercase tracking-[0.3em]">The Future of SMM Automation</span>
          </div>

          {/* Title */}
          <h1 className="text-7xl md:text-9xl font-black text-white tracking-tighter uppercase mb-10 leading-[0.85] animate-in fade-in slide-in-from-bottom-6 duration-700 delay-100">
            Scale Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400">Social</span> <br />
            Presence <span className="text-blue-500 italic drop-shadow-[0_0_15px_rgba(59,130,246,0.3)]">Instantly.</span>
          </h1>

          {/* Description */}
          <p className="text-xl md:text-3xl text-white/60 font-medium leading-tight max-w-3xl mx-auto mb-16 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200">
            BoostPilot is the ultimate automation platform for TikTok, Instagram, YouTube, and more. 
            Reliable delivery, 24/7 support, and unbeatable prices.
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-8 animate-in fade-in slide-in-from-bottom-10 duration-700 delay-300">
            <Link
              href={siteConfig.links.bot}
              className="w-full sm:w-auto px-16 py-7 bg-white text-black text-[11px] font-black uppercase tracking-[0.4em] rounded-[2rem] hover:bg-blue-500 hover:text-white transition-all shadow-[0_20px_40px_rgba(255,255,255,0.1)] hover:shadow-blue-500/20 flex items-center justify-center gap-3 group active:scale-95"
            >
              Get Started <ChevronRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
            </Link>
            <Link
              href="/services"
              className="w-full sm:w-auto px-16 py-7 bg-white/5 border border-white/10 text-white text-[11px] font-black uppercase tracking-[0.4em] rounded-[2rem] hover:bg-white/10 hover:border-white/20 transition-all flex items-center justify-center gap-3 active:scale-95"
            >
              View Services
            </Link>
          </div>

          {/* Trust Signals */}
          <div className="mt-32 pt-16 border-t border-white/10 grid grid-cols-2 md:grid-cols-4 gap-12 animate-in fade-in duration-1000 delay-500">
            <div className="flex flex-col items-center gap-3">
              <span className="text-4xl font-black text-white tracking-tighter">{siteConfig.stats.ordersProcessed}</span>
              <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">Orders Processed</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <span className="text-4xl font-black text-white tracking-tighter">{siteConfig.stats.uptime}</span>
              <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">System Uptime</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <span className="text-4xl font-black text-white tracking-tighter">{siteConfig.stats.activeUsers}</span>
              <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">Active Users</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <span className="text-4xl font-black text-white tracking-tighter">{siteConfig.stats.globalCoverage}</span>
              <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">Countries</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
