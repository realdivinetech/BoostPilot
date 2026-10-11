import { siteConfig } from "@/config/site";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

export function CTA() {
  return (
    <section className="py-40 overflow-hidden relative">
      {/* Dynamic Background */}
      <div className="absolute inset-0 bg-neutral-950 -z-20"></div>
      <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-purple-600/20 to-pink-600/20 -z-10"></div>
      
      {/* Animated Glows */}
      <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-blue-500/10 blur-[150px] rounded-full -translate-y-1/2 translate-x-1/2 -z-10 animate-pulse"></div>
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-purple-500/10 blur-[120px] rounded-full translate-y-1/2 -translate-x-1/2 -z-10"></div>

      <div className="container mx-auto px-6 text-center">
        <div className="max-w-4xl mx-auto p-8 sm:p-16 md:p-24 rounded-[4rem] bg-white/[0.02] border border-white/5 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-purple-500/5 -z-10"></div>
          
          <p className="text-blue-400 text-[10px] font-black uppercase tracking-[0.5em] mb-8">Get Started Now</p>
          <h2 className="text-4xl sm:text-6xl md:text-8xl font-black text-white tracking-tighter uppercase mb-10 leading-[0.95] pt-2">
            Ready to <br /><span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400">Take Flight?</span>
          </h2>
          <p className="text-xl md:text-2xl text-white/50 font-medium max-w-2xl mx-auto mb-16 leading-relaxed">
            Join thousands of creators and businesses growing their social media presence with {siteConfig.name}.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-8">
            <Link
              href={siteConfig.links.bot}
              className="w-full sm:w-auto px-16 py-7 bg-white text-black text-[11px] font-black uppercase tracking-[0.4em] rounded-[2rem] hover:bg-blue-500 hover:text-white transition-all shadow-2xl hover:shadow-blue-500/40 flex items-center justify-center gap-3 group active:scale-95"
            >
              Open Mini App <ChevronRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
            </Link>
            <Link
              href="/services"
              className="w-full sm:w-auto px-16 py-7 bg-white/5 border border-white/10 text-white text-[11px] font-black uppercase tracking-[0.4em] rounded-[2rem] hover:bg-white/10 hover:border-white/20 transition-all flex items-center justify-center gap-3 active:scale-95"
            >
              View Pricing
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
