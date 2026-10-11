import Link from "next/link";
import { siteConfig } from "@/config/site";
import { UserPlus, Wallet, Search, Edit3, Send, BarChart3, ChevronRight } from "lucide-react";

export const metadata = {
  title: "How It Works | BoostPilot",
  description: "Learn how to use BoostPilot to grow your social media presence in 6 simple steps.",
};

const steps = [
  {
    title: "Create Account",
    description: "Sign up through our Telegram bot or Mini App to get started instantly.",
    icon: UserPlus,
    color: "from-blue-600 to-blue-400",
  },
  {
    title: "Add Funds",
    description: "Securely add credits to your wallet using our various payment gateways.",
    icon: Wallet,
    color: "from-purple-600 to-purple-400",
  },
  {
    title: "Browse Services",
    description: "Select your platform, category, and the specific service you need.",
    icon: Search,
    color: "from-blue-600 to-purple-600",
  },
  {
    title: "Configure Order",
    description: "Provide your target link and the quantity you wish to order.",
    icon: Edit3,
    color: "from-blue-400 to-blue-600",
  },
  {
    title: "Submit Order",
    description: "Review your order details and submit. Automation takes over immediately.",
    icon: Send,
    color: "from-purple-400 to-purple-600",
  },
  {
    title: "Track Progress",
    description: "Monitor your order status and delivery in real-time through your dashboard.",
    icon: BarChart3,
    color: "from-blue-500 to-purple-500",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="pt-32 pb-24">
      <div className="container mx-auto px-6">
        {/* Header */}
        <div className="text-center mb-24">
          <p className="text-blue-500 text-xs font-black uppercase tracking-[0.4em] mb-4">Simple Process</p>
          <h1 className="text-5xl md:text-7xl font-black text-white tracking-tighter uppercase mb-8">
            How It <span className="text-white/70">Works</span>
          </h1>
          <p className="text-xl text-white/70 font-medium leading-relaxed max-w-2xl mx-auto">
            Get started with BoostPilot in minutes. Our platform is designed for speed and ease of use.
          </p>
        </div>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-32 relative">
          {/* Connection Line (Desktop) */}
          <div className="hidden lg:block absolute top-1/2 left-0 w-full h-px bg-white/5 -z-10"></div>
          
          {steps.map((step, index) => (
            <div key={step.title} className="relative group">
              <div className="p-10 rounded-[2.5rem] bg-white/[0.02] border border-white/5 hover:bg-white/[0.04] hover:border-white/10 transition-all duration-500 h-full">
                <div className="flex items-center justify-between mb-8">
                  <div className={`w-16 h-16 rounded-2xl bg-gradient-to-tr ${step.color} flex items-center justify-center shadow-lg shadow-blue-600/10 group-hover:scale-110 transition-transform`}>
                    <step.icon className="w-8 h-8 text-white" />
                  </div>
                  <span className="text-4xl font-black text-white/5 tracking-tighter group-hover:text-white/10 transition-colors">0{index + 1}</span>
                </div>
                <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-4">{step.title}</h2>
                <p className="text-white/70 text-sm font-medium leading-relaxed">{step.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* CTA Section */}
        <div className="max-w-4xl mx-auto p-12 md:p-16 rounded-[3rem] bg-white/[0.02] border border-white/5 text-center">
          <h2 className="text-3xl md:text-4xl font-black text-white uppercase tracking-tight mb-6">Ready to grow your presence?</h2>
          <p className="text-white/70 text-lg font-medium mb-10">Experience the power of automated social media growth today.</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
            <Link
              href={siteConfig.links.bot}
              className="w-full sm:w-auto px-10 py-5 bg-white text-black text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-blue-500 hover:text-white transition-all shadow-xl active:scale-95"
            >
              Start via Telegram
            </Link>
            <Link
              href="/miniapp"
              className="w-full sm:w-auto px-10 py-5 bg-white/5 border border-white/10 text-white text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-white/10 transition-all flex items-center justify-center gap-2 group active:scale-95"
            >
              Access Mini App <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
