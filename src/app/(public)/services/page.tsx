import { siteConfig } from "@/config/site";
import { Zap, Star, Shield, Search, TrendingUp, Users, Play, Heart, MessageCircle } from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "Services | BoostPilot",
  description: "Explore our wide range of social media growth services for TikTok, Instagram, YouTube, and more.",
};

const serviceCategories = [
  {
    name: "TikTok",
    icon: "TikTok",
    color: "from-[#00f2ea] to-[#ff0050]",
    services: [
      { name: "Followers", price: "0.80", speed: "Instant", icon: Users },
      { name: "Likes", price: "0.40", speed: "Instant", icon: Heart },
      { name: "Views", price: "0.01", speed: "Instant", icon: Play },
      { name: "Shares", price: "0.15", speed: "Instant", icon: TrendingUp },
    ]
  },
  {
    name: "Instagram",
    icon: "Instagram",
    color: "from-[#f09433] via-[#e6683c] to-[#bc1888]",
    services: [
      { name: "Real Followers", price: "1.20", speed: "Fast", icon: Users },
      { name: "High Quality Likes", price: "0.60", speed: "Instant", icon: Heart },
      { name: "Story Views", price: "0.30", speed: "Instant", icon: Play },
      { name: "Comments", price: "2.50", speed: "Natural", icon: MessageCircle },
    ]
  },
  {
    name: "YouTube",
    icon: "YouTube",
    color: "from-[#FF0000] to-[#282828]",
    services: [
      { name: "Subscribers", price: "15.00", speed: "Gradual", icon: Users },
      { name: "Watch Time Hours", price: "8.50", speed: "Stable", icon: Play },
      { name: "Video Likes", price: "2.00", speed: "Fast", icon: Heart },
      { name: "High Retention Views", price: "4.50", speed: "Natural", icon: TrendingUp },
    ]
  },
  {
    name: "Telegram",
    icon: "Telegram",
    color: "from-[#0088cc] to-[#00a2ed]",
    services: [
      { name: "Channel Members", price: "1.50", speed: "Instant", icon: Users },
      { name: "Post Views", price: "0.05", speed: "Fast", icon: Play },
      { name: "Reactions", price: "0.10", speed: "Instant", icon: Star },
      { name: "Group Members", price: "1.80", speed: "Fast", icon: Users },
    ]
  }
];

export default function ServicesPage() {
  return (
    <div className="pt-32 pb-24">
      <div className="container mx-auto px-6">
        {/* Header */}
        <div className="max-w-4xl mb-24">
          <p className="text-blue-500 text-xs font-black uppercase tracking-[0.4em] mb-4">Our Services</p>
          <h1 className="text-5xl md:text-7xl font-black text-white tracking-tighter uppercase mb-8 leading-[0.9]">
            Premium <span className="text-white/70">Growth</span> Solutions
          </h1>
          <p className="text-xl text-white/70 font-medium leading-relaxed max-w-2xl">
            Choose from over 1,000+ specialized services designed to boost your social presence across all major platforms.
          </p>
        </div>

        {/* Categories Grid */}
        <div className="space-y-32">
          {serviceCategories.map((category) => (
            <div key={category.name} className="relative">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-12">
                <div>
                  <div className={`w-16 h-1 bg-gradient-to-r ${category.color} mb-6 rounded-full`}></div>
                  <h2 className="text-4xl font-black text-white uppercase tracking-tighter">{category.name} <span className="text-white/70">Services</span></h2>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-white/50 text-[10px] font-black uppercase tracking-widest">Pricing starts from</span>
                  <span className="text-white text-2xl font-black tracking-tight">$0.01<span className="text-white/50 text-sm">/1k</span></span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {category.services.map((service) => (
                  <div key={service.name} className="group p-8 rounded-[2.5rem] bg-white/[0.02] border border-white/5 hover:border-blue-500/30 transition-all duration-500 hover:-translate-y-2">
                    <div className="w-14 h-14 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-center mb-8 group-hover:bg-blue-600/10 transition-colors">
                      <service.icon className="w-6 h-6 text-white/70 group-hover:text-blue-500 transition-colors" />
                    </div>
                    <h3 className="text-xl font-black text-white uppercase tracking-tight mb-2">{service.name}</h3>
                    <div className="flex items-center gap-2 mb-8">
                      <span className="text-blue-500 text-[10px] font-black uppercase tracking-widest px-2 py-1 bg-blue-500/10 rounded-lg">{service.speed}</span>
                      <span className="text-white/50 text-[10px] font-black uppercase tracking-widest">Delivery</span>
                    </div>
                    <div className="pt-6 border-t border-white/5 flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-white/50 text-[9px] font-black uppercase tracking-widest mb-1">Price per 1k</span>
                        <span className="text-white font-black text-lg">${service.price}</span>
                      </div>
                      <Link 
                        href={siteConfig.links.bot}
                        aria-label={`Order ${service.name} for ${category.name}`}
                        className="w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center hover:bg-blue-600 transition-colors group/btn"
                      >
                        <Zap className="w-4 h-4 text-white group-hover/btn:fill-white transition-all" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Feature Highlights */}
        <div className="mt-32 grid grid-cols-1 md:grid-cols-3 gap-12 p-12 md:p-24 rounded-[4rem] bg-[#070707] border border-white/5">
          <div className="space-y-6">
            <div className="w-12 h-12 rounded-2xl bg-blue-600/20 flex items-center justify-center">
              <Shield className="w-6 h-6 text-blue-500" />
            </div>
            <h3 className="text-xl font-black text-white uppercase tracking-tight">Safe & Secure</h3>
            <p className="text-white/70 text-sm font-medium leading-relaxed">
              We use the safest delivery methods that comply with social media platform guidelines to ensure your account remains secure.
            </p>
          </div>
          <div className="space-y-6">
            <div className="w-12 h-12 rounded-2xl bg-purple-600/20 flex items-center justify-center">
              <Search className="w-6 h-6 text-purple-500" />
            </div>
            <h3 className="text-xl font-black text-white uppercase tracking-tight">Real-time Tracking</h3>
            <p className="text-white/70 text-sm font-medium leading-relaxed">
              Monitor your order progress in real-time through our advanced dashboard. You&apos;ll know exactly when your order is completed.
            </p>
          </div>
          <div className="space-y-6">
            <div className="w-12 h-12 rounded-2xl bg-orange-600/20 flex items-center justify-center">
              <Star className="w-6 h-6 text-orange-500" />
            </div>
            <h3 className="text-xl font-black text-white uppercase tracking-tight">24/7 Support</h3>
            <p className="text-white/70 text-sm font-medium leading-relaxed">
              Our dedicated support team is available around the clock to assist you with any questions or issues you may have.
            </p>
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="mt-32 text-center">
          <h2 className="text-4xl md:text-5xl font-black text-white uppercase tracking-tighter mb-8">Can&apos;t find what you&apos;re <span className="text-blue-500">looking for</span>?</h2>
          <p className="text-white/70 text-xl font-medium max-w-2xl mx-auto mb-12">
            Our full catalog contains over 1,000+ services. Start our Telegram bot to explore all available options.
          </p>
          <Link
            href={siteConfig.links.bot}
            className="inline-flex items-center gap-3 px-12 py-5 bg-white text-black text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-blue-500 hover:text-white transition-all shadow-2xl active:scale-95"
          >
            Explore All Services
          </Link>
        </div>
      </div>
    </div>
  );
}
