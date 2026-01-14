import { siteConfig } from "@/config/site";

export function Stats() {
  return (
    <section className="relative py-24 bg-white/[0.01] border-y border-white/5 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-blue-600/5 via-purple-600/5 to-pink-600/5 -z-10"></div>
      
      <div className="container mx-auto px-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-16">
          <div className="max-w-md">
            <h4 className="text-blue-400 text-[10px] font-black uppercase tracking-[0.4em] mb-4">Real-time Metrics</h4>
            <h2 className="text-4xl md:text-5xl font-black text-white tracking-tighter uppercase leading-[0.9] mb-6">
              Unmatched <br /><span className="text-white/10">Performance</span>
            </h2>
            <p className="text-white/40 text-lg font-medium leading-relaxed">
              We&apos;ve built the most reliable infrastructure in the SMM industry, ensuring speed and stability.
            </p>
          </div>
          
          <div className="flex-1 grid grid-cols-2 lg:grid-cols-4 gap-6 w-full">
            {[
              { label: "Orders/Min", value: "850+", color: "from-blue-500/20 to-cyan-500/20", iconColor: "text-blue-400" },
              { label: "API Latency", value: "<150ms", color: "from-purple-500/20 to-pink-500/20", iconColor: "text-purple-400" },
              { label: "Success Rate", value: "99.9%", color: "from-green-500/20 to-emerald-500/20", iconColor: "text-green-400" },
              { label: "Support", value: "24/7", color: "from-orange-500/20 to-yellow-500/20", iconColor: "text-orange-400" },
            ].map((stat) => (
              <div 
                key={stat.label} 
                className="relative p-8 rounded-[2.5rem] bg-white/[0.03] border border-white/5 group hover:border-white/10 transition-all duration-500 overflow-hidden"
              >
                {/* Background hover gradient */}
                <div className={`absolute inset-0 bg-gradient-to-br ${stat.color} opacity-0 group-hover:opacity-100 transition-opacity duration-500 -z-10`}></div>
                
                <div className={`text-3xl font-black text-white mb-2 ${stat.iconColor} transition-colors duration-500 tracking-tighter`}>{stat.value}</div>
                <div className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
