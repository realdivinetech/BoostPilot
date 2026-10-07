
import { Zap, Shield, Clock, TrendingUp, Search, Smartphone } from "lucide-react";

export function Features() {
  return (
    <section className="relative py-32 overflow-hidden">
      {/* Background accents */}
      <div className="absolute top-1/2 left-0 w-[500px] h-[500px] bg-blue-600/5 blur-[120px] rounded-full -z-10"></div>
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-purple-600/5 blur-[100px] rounded-full -z-10"></div>

      <div className="container mx-auto px-6">
        <div className="text-center mb-24">
          <p className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400 text-xs font-black uppercase tracking-[0.5em] mb-6">Core Capabilities</p>
          <h2 className="text-5xl md:text-7xl font-black text-white tracking-tighter uppercase leading-none">
            Everything You Need <br /><span className="text-white/10">To Scale</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
          {[
            {
              title: "Instant Delivery",
              desc: "Automation at its finest. Most orders start within seconds of placement.",
              icon: Zap,
              color: "text-blue-400",
              bg: "bg-blue-400/10",
              border: "hover:border-blue-500/50",
              shadow: "hover:shadow-[0_0_40px_rgba(59,130,246,0.1)]",
              glow: "to-blue-500/5"
            },
            {
              title: "Secure Payments",
              desc: "Multiple secure payment gateways ensuring your transactions are always safe.",
              icon: Shield,
              color: "text-purple-400",
              bg: "bg-purple-400/10",
              border: "hover:border-purple-500/50",
              shadow: "hover:shadow-[0_0_40px_rgba(168,85,247,0.1)]",
              glow: "to-purple-500/5"
            },
            {
              title: "24/7 Support",
              desc: "Dedicated support team available around the clock via Telegram and Email.",
              icon: Clock,
              color: "text-orange-400",
              bg: "bg-orange-400/10",
              border: "hover:border-orange-500/50",
              shadow: "hover:shadow-[0_0_40px_rgba(249,115,22,0.1)]",
              glow: "to-orange-500/5"
            },
            {
              title: "Growth Analytics",
              desc: "Track your progress with real-time updates directly in our Mini App.",
              icon: TrendingUp,
              color: "text-green-400",
              bg: "bg-green-400/10",
              border: "hover:border-green-500/50",
              shadow: "hover:shadow-[0_0_40px_rgba(34,197,94,0.1)]",
              glow: "to-green-500/5"
            },
            {
              title: "Massive Catalog",
              desc: "Over 1,000+ services across all major social media platforms.",
              icon: Search,
              color: "text-pink-400",
              bg: "bg-pink-400/10",
              border: "hover:border-pink-500/50",
              shadow: "hover:shadow-[0_0_40px_rgba(236,72,153,0.1)]",
              glow: "to-pink-500/5"
            },
            {
              title: "Mobile First",
              desc: "Experience the power of BoostPilot directly through our Telegram Mini App.",
              icon: Smartphone,
              color: "text-cyan-400",
              bg: "bg-cyan-400/10",
              border: "hover:border-cyan-500/50",
              shadow: "hover:shadow-[0_0_40px_rgba(6,182,212,0.1)]",
              glow: "to-cyan-500/5"
            }
          ].map((feature) => (
            <div 
              key={feature.title} 
              className={`p-12 rounded-[3.5rem] bg-white/[0.03] border border-white/5 ${feature.border} ${feature.shadow} transition-all duration-500 group relative overflow-hidden`}
            >
              {/* Hover gradient background */}
              <div className={`absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 -z-10 bg-gradient-to-br from-transparent ${feature.glow}`}></div>
              
              <div className={`w-20 h-20 rounded-3xl ${feature.bg} flex items-center justify-center mb-10 group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 shadow-xl`}>
                <feature.icon className={`w-10 h-10 ${feature.color} drop-shadow-[0_0_8px_currentColor]`} />
              </div>
              <h3 className="text-2xl font-black text-white uppercase tracking-tight mb-6">{feature.title}</h3>
              <p className="text-white/50 text-base font-medium leading-relaxed">{feature.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
