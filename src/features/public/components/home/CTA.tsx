import { siteConfig } from "@/config/site";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

export function CTA() {
  return (
    <section className="py-32 overflow-hidden relative">
      <div className="absolute inset-0 bg-blue-600 -z-10"></div>
      <div className="absolute inset-0 bg-gradient-to-br from-blue-700 to-blue-500 -z-10"></div>
      
      {/* Decorative Circles */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-white/10 blur-[100px] rounded-full -translate-y-1/2 translate-x-1/2 -z-10"></div>
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-black/10 blur-[80px] rounded-full translate-y-1/2 -translate-x-1/2 -z-10"></div>

      <div className="container mx-auto px-6 text-center">
        <h2 className="text-5xl md:text-7xl font-black text-white tracking-tighter uppercase mb-8 leading-none">
          Ready to <br /><span className="text-white/40">Take Flight?</span>
        </h2>
        <p className="text-xl text-white/80 font-medium max-w-xl mx-auto mb-12">
          Join thousands of satisfied customers and start growing your social media presence today with {siteConfig.name}.
        </p>
        
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
          <Link
            href={siteConfig.links.bot}
            className="w-full sm:w-auto px-12 py-6 bg-white text-black text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-black hover:text-white transition-all shadow-2xl shadow-black/10 flex items-center justify-center gap-2 group"
          >
            Open Mini App <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
          <Link
            href="/services"
            className="w-full sm:w-auto px-12 py-6 bg-white/10 border border-white/20 text-white text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-white/20 transition-all flex items-center justify-center gap-2"
          >
            View Pricing
          </Link>
        </div>
      </div>
    </section>
  );
}
