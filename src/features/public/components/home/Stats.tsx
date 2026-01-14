import { siteConfig } from "@/config/site";

export function Stats() {
  return (
    <section className="py-20 bg-white/[0.02] border-y border-white/5 overflow-hidden">
      <div className="container mx-auto px-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-12">
          <div className="max-w-md">
            <h2 className="text-3xl md:text-4xl font-black text-white tracking-tighter uppercase leading-none mb-4">
              Unmatched <br /><span className="text-white/20">Performance</span>
            </h2>
            <p className="text-white/40 font-medium">
              We&apos;ve built the most reliable infrastructure in the SMM industry.
            </p>
          </div>
          
          <div className="flex-1 grid grid-cols-2 lg:grid-cols-4 gap-8 w-full">
            {[
              { label: "Orders/Min", value: "850+" },
              { label: "API Latency", value: "<150ms" },
              { label: "Success Rate", value: "99.9%" },
              { label: "Support", value: "24/7" },
            ].map((stat) => (
              <div key={stat.label} className="p-8 rounded-[2rem] bg-white/[0.03] border border-white/5 group hover:border-blue-500/30 transition-all">
                <div className="text-2xl font-black text-white mb-1 group-hover:text-blue-500 transition-colors">{stat.value}</div>
                <div className="text-[9px] font-black text-white/20 uppercase tracking-[0.2em]">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
