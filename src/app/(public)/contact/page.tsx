import { siteConfig } from "@/config/site";
import { Mail, MapPin, Send, MessageSquare, Clock, Globe, ChevronRight } from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "Contact Us | BoostPilot",
  description: "Get in touch with BoostPilot for support, business inquiries, or technical assistance.",
};

export default function ContactPage() {
  return (
    <div className="pt-32 pb-24">
      <div className="container mx-auto px-6">
        {/* Header */}
        <div className="max-w-4xl mb-24">
          <h4 className="text-blue-500 text-xs font-black uppercase tracking-[0.4em] mb-4">Get In Touch</h4>
          <h1 className="text-5xl md:text-7xl font-black text-white tracking-tighter uppercase mb-8 leading-[0.9]">
            We&apos;re Here to <span className="text-white/40">Help</span>
          </h1>
          <p className="text-xl text-white/40 font-medium leading-relaxed max-w-2xl">
            Have questions about our services or need assistance with an order? Our team is available 24/7.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-24 items-start">
          {/* Contact Information */}
          <div className="space-y-12">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="p-8 rounded-[2.5rem] bg-white/[0.02] border border-white/5 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-600/20 flex items-center justify-center">
                  <Mail className="w-6 h-6 text-blue-500" />
                </div>
                <h3 className="text-lg font-black text-white uppercase tracking-tight">Email Us</h3>
                <p className="text-white/40 text-sm font-medium leading-relaxed">For general inquiries and business proposals.</p>
                <a href={`mailto:${siteConfig.contact.email}`} className="text-white font-black hover:text-blue-500 transition-colors">
                  {siteConfig.contact.email}
                </a>
              </div>
              
              <div className="p-8 rounded-[2.5rem] bg-white/[0.02] border border-white/5 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-purple-600/20 flex items-center justify-center">
                  <Send className="w-6 h-6 text-purple-500" />
                </div>
                <h3 className="text-lg font-black text-white uppercase tracking-tight">Telegram Support</h3>
                <p className="text-white/40 text-sm font-medium leading-relaxed">Direct support via our official Telegram channel.</p>
                <Link href={siteConfig.links.telegram} className="text-white font-black hover:text-purple-500 transition-colors">
                  @BoostPilotSupport
                </Link>
              </div>

              <div className="p-8 rounded-[2.5rem] bg-white/[0.02] border border-white/5 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-orange-600/20 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-orange-500" />
                </div>
                <h3 className="text-lg font-black text-white uppercase tracking-tight">Availability</h3>
                <p className="text-white/40 text-sm font-medium leading-relaxed">Our support team works around the clock.</p>
                <p className="text-white font-black">24/7/365</p>
              </div>

              <div className="p-8 rounded-[2.5rem] bg-white/[0.02] border border-white/5 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-green-600/20 flex items-center justify-center">
                  <Globe className="w-6 h-6 text-green-500" />
                </div>
                <h3 className="text-lg font-black text-white uppercase tracking-tight">Global Office</h3>
                <p className="text-white/40 text-sm font-medium leading-relaxed">{siteConfig.contact.address}</p>
                <p className="text-white font-black">{siteConfig.legal.entity}</p>
              </div>
            </div>

            {/* Support Notice */}
            <div className="p-10 rounded-[3rem] bg-blue-600/5 border border-blue-600/10">
              <div className="flex gap-6">
                <div className="w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center shrink-0 shadow-lg shadow-blue-600/20">
                  <MessageSquare className="w-6 h-6 text-white" />
                </div>
                <div className="space-y-2">
                  <h4 className="text-lg font-black text-white uppercase tracking-tight">Quick Tip</h4>
                  <p className="text-white/60 text-sm font-medium leading-relaxed">
                    The fastest way to get support for an existing order is through our Telegram bot&apos;s ticket system. Please have your Order ID ready for faster processing.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <div className="p-12 md:p-16 rounded-[4rem] bg-[#070707] border border-white/5 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-blue-600/5 blur-[120px] rounded-full -mr-48 -mt-48"></div>
            
            <form className="relative z-10 space-y-8" onSubmit={(e) => e.preventDefault()}>
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em] ml-2">Your Name</label>
                    <input 
                      type="text" 
                      placeholder="John Doe"
                      className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4 text-white placeholder:text-white/10 focus:outline-none focus:border-blue-500/50 transition-colors"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em] ml-2">Email Address</label>
                    <input 
                      type="email" 
                      placeholder="john@example.com"
                      className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4 text-white placeholder:text-white/10 focus:outline-none focus:border-blue-500/50 transition-colors"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em] ml-2">Subject</label>
                  <input 
                    type="text" 
                    placeholder="How can we help?"
                    className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4 text-white placeholder:text-white/10 focus:outline-none focus:border-blue-500/50 transition-colors"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em] ml-2">Message</label>
                  <textarea 
                    rows={5}
                    placeholder="Write your message here..."
                    className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-6 text-white placeholder:text-white/10 focus:outline-none focus:border-blue-500/50 transition-colors resize-none"
                  ></textarea>
                </div>
              </div>

              <button className="w-full py-6 bg-white text-black text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-blue-500 hover:text-white transition-all shadow-xl flex items-center justify-center gap-3 group">
                Send Message <Send className="w-4 h-4 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
