import { siteConfig } from "@/config/site";
import { Zap, ChevronRight, Play, Shield, Star } from "lucide-react";
import Link from "next/link";

export function Hero() {
  return (
    <section className="relative pt-32 pb-20 md:pt-48 md:pb-32 overflow-hidden">
      {/* Background Gradients */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-blue-600/10 blur-[120px] rounded-full -z-10"></div>
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-purple-600/5 blur-[100px] rounded-full -z-10"></div>
      
      <div className="container mx-auto px-6">
        <div className="max-w-4xl mx-auto text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.03] border border-white/10 mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
            <span className="text-[10px] font-black text-white/60 uppercase tracking-[0.2em]">The Future of SMM Automation</span>
          </div>

          {/* Title */}
          <h1 className="text-6xl md:text-8xl font-black text-white tracking-tighter uppercase mb-8 leading-[0.85] animate-in fade-in slide-in-from-bottom-6 duration-700 delay-100">
            Scale Your <span className="text-white/20">Social</span> <br />
            Presence <span className="text-blue-500 italic">Instantly.</span>
          </h1>

          {/* Description */}
          <p className="text-xl md:text-2xl text-white/40 font-medium leading-relaxed max-w-2xl mx-auto mb-12 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200">
            BoostPilot is the ultimate automation platform for TikTok, Instagram, YouTube, and more. 
            Reliable delivery, 24/7 support, and unbeatable prices.
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 animate-in fade-in slide-in-from-bottom-10 duration-700 delay-300">
            <Link
              href={siteConfig.links.bot}
              className="w-full sm:w-auto px-12 py-6 bg-white text-black text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-blue-500 hover:text-white transition-all shadow-2xl shadow-white/5 flex items-center justify-center gap-2 group"
            >
              Get Started <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link
              href="/services"
              className="w-full sm:w-auto px-12 py-6 bg-white/5 border border-white/10 text-white text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-white/10 transition-all flex items-center justify-center gap-2"
            >
              View Services
            </Link>
          </div>

          {/* Trust Signals */}
          <div className="mt-20 pt-12 border-t border-white/5 grid grid-cols-2 md:grid-cols-4 gap-8 animate-in fade-in duration-1000 delay-500">
            <div className="flex flex-col items-center gap-2">
              <span className="text-2xl font-black text-white">{siteConfig.stats.ordersProcessed}</span>
              <span className="text-[10px] font-black text-white/20 uppercase tracking-widest">Orders Processed</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <span className="text-2xl font-black text-white">{siteConfig.stats.uptime}</span>
              <span className="text-[10px] font-black text-white/20 uppercase tracking-widest">System Uptime</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <span className="text-2xl font-black text-white">{siteConfig.stats.activeUsers}</span>
              <span className="text-[10px] font-black text-white/20 uppercase tracking-widest">Active Users</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <span className="text-2xl font-black text-white">{siteConfig.stats.globalCoverage}</span>
              <span className="text-[10px] font-black text-white/20 uppercase tracking-widest">Countries</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
