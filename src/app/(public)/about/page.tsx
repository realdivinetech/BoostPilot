import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Zap, Shield, Globe, Award, ChevronRight } from "lucide-react";

export const metadata = {
  title: "About Us | BoostPilot",
  description: "Learn about BoostPilot's mission to provide reliable, automated social media growth solutions.",
};

export default function AboutPage() {
  return (
    <div className="pt-32 pb-24">
      <div className="container mx-auto px-6">
        {/* Header */}
        <div className="max-w-4xl mb-24">
          <p className="text-blue-500 text-xs font-black uppercase tracking-[0.4em] mb-4">Our Mission</p>
          <h1 className="text-5xl md:text-7xl font-black text-white tracking-tighter uppercase mb-8 leading-[0.9]">
            Pioneering <span className="text-white/40">Social</span> Automation
          </h1>
          <p className="text-xl text-white/40 font-medium leading-relaxed max-w-2xl">
            BoostPilot was founded on the principle of making high-quality social media growth accessible, reliable, and fully automated.
          </p>
        </div>

        {/* Vision & Mission */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-32">
          <div className="p-12 rounded-[3rem] bg-white/[0.02] border border-white/5">
            <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">Our Vision</h2>
            <p className="text-white/40 text-lg font-medium leading-relaxed">
              To become the world&apos;s most trusted platform for social media automation, empowering creators, brands, and agencies to scale their digital footprint with confidence.
            </p>
          </div>
          <div className="p-12 rounded-[3rem] bg-gradient-to-tr from-blue-600/10 to-purple-600/5 border border-white/10">
            <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">Our Commitment</h2>
            <p className="text-white/60 text-lg font-medium leading-relaxed">
              We are committed to continuous innovation, ensuring our systems adapt to the ever-changing landscape of social media algorithms while maintaining 99.9% uptime.
            </p>
          </div>
        </div>

        {/* Core Values */}
        <div className="mb-32">
          <div className="text-center mb-24">
            <p className="text-blue-500 text-xs font-black uppercase tracking-[0.4em] mb-4">Why Choose Us</p>
            <h2 className="text-4xl md:text-5xl font-black text-white tracking-tighter uppercase">Our Core <span className="text-white/40">Values</span></h2>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { title: "Reliability", desc: "Our systems are built for 24/7 operation with zero downtime.", icon: Shield },
              { title: "Speed", desc: "Instant start and rapid delivery across all our services.", icon: Zap },
              { title: "Global Reach", desc: "Supporting customers and platforms from all over the world.", icon: Globe },
              { title: "Quality", desc: "Strict quality control for every service we provide.", icon: Award },
            ].map((value) => (
              <div key={value.title} className="text-center group">
                <div className="w-20 h-20 rounded-3xl bg-white/[0.02] border border-white/5 flex items-center justify-center mx-auto mb-8 group-hover:scale-110 group-hover:bg-blue-600/10 transition-all duration-500">
                  <value.icon className="w-10 h-10 text-blue-500" />
                </div>
                <h3 className="text-lg font-black text-white uppercase tracking-tight mb-4">{value.title}</h3>
                <p className="text-white/40 text-sm font-medium leading-relaxed">{value.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Bot Link Section */}
        <div className="relative p-12 md:p-24 rounded-[3.5rem] bg-[#070707] border border-white/5 overflow-hidden text-center">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-blue-600/10 blur-[100px] rounded-full"></div>
          
          <div className="relative z-10">
            <h2 className="text-4xl md:text-6xl font-black text-white tracking-tighter uppercase mb-8">Ready to join the <span className="text-blue-500">Pilot</span>?</h2>
            <p className="text-white/40 text-xl font-medium max-w-2xl mx-auto mb-12">
              Join over 50,000 active users growing their social presence with BoostPilot.
            </p>
            <Link
              href={siteConfig.links.bot}
              className="inline-flex items-center gap-3 px-12 py-5 bg-white text-black text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-blue-500 hover:text-white transition-all shadow-2xl group active:scale-95"
            >
              Start via Telegram <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>

        {/* Non-Affiliation Disclaimer */}
        <div className="mt-24 pt-12 border-t border-white/5 text-center">
          <p className="text-white/50 text-[10px] font-black uppercase tracking-[0.4em] leading-relaxed max-w-4xl mx-auto">
            BoostPilot is an independent platform and is not affiliated, associated, authorized, endorsed by, or in any way officially connected with TikTok, Instagram, YouTube, Telegram, X, Facebook, or any of their subsidiaries or affiliates.
          </p>
        </div>
      </div>
    </div>
  );
}
