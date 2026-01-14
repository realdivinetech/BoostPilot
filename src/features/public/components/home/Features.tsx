import { siteConfig } from "@/config/site";
import { Zap, Shield, Clock, TrendingUp, Search, Smartphone } from "lucide-react";

export function Features() {
  return (
    <section className="py-32 overflow-hidden">
      <div className="container mx-auto px-6">
        <div className="text-center mb-24">
          <h4 className="text-blue-500 text-xs font-black uppercase tracking-[0.4em] mb-4">Core Capabilities</h4>
          <h2 className="text-4xl md:text-6xl font-black text-white tracking-tighter uppercase">
            Everything You Need <br /><span className="text-white/20">To Scale</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[
            {
              title: "Instant Delivery",
              desc: "Automation at its finest. Most orders start within seconds of placement.",
              icon: Zap,
              color: "text-blue-500",
              bg: "bg-blue-500/10"
            },
            {
              title: "Secure Payments",
              desc: "Multiple secure payment gateways ensuring your transactions are always safe.",
              icon: Shield,
              color: "text-purple-500",
              bg: "bg-purple-500/10"
            },
            {
              title: "24/7 Support",
              desc: "Dedicated support team available around the clock via Telegram and Email.",
              icon: Clock,
              color: "text-orange-500",
              bg: "bg-orange-500/10"
            },
            {
              title: "Growth Analytics",
              desc: "Track your progress with real-time updates directly in our Mini App.",
              icon: TrendingUp,
              color: "text-green-500",
              bg: "bg-green-500/10"
            },
            {
              title: "Massive Catalog",
              desc: "Over 1,000+ services across all major social media platforms.",
              icon: Search,
              color: "text-pink-500",
              bg: "bg-pink-500/10"
            },
            {
              title: "Mobile First",
              desc: "Experience the power of BoostPilot directly through our Telegram Mini App.",
              icon: Smartphone,
              color: "text-cyan-500",
              bg: "bg-cyan-500/10"
            }
          ].map((feature) => (
            <div key={feature.title} className="p-10 rounded-[3rem] bg-white/[0.02] border border-white/5 hover:border-white/10 transition-all group">
              <div className={`w-16 h-16 rounded-2xl ${feature.bg} flex items-center justify-center mb-8 group-hover:scale-110 transition-transform`}>
                <feature.icon className={`w-8 h-8 ${feature.color}`} />
              </div>
              <h3 className="text-xl font-black text-white uppercase tracking-tight mb-4">{feature.title}</h3>
              <p className="text-white/40 text-sm font-medium leading-relaxed">{feature.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
