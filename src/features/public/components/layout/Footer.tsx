import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Zap, Send, Mail, MapPin, Twitter, Facebook, Instagram } from "lucide-react";

export function Footer() {
  const currentYear = new Date().getFullYear();

  const footerLinks = {
    platform: [
      { name: "Services", href: "/services" },
      { name: "How It Works", href: "/how-it-works" },
      { name: "API Docs", href: "/api-docs" },
    ],
    company: [
      { name: "About Us", href: "/about" },
      { name: "Contact", href: "/contact" },
      { name: "Support", href: siteConfig.links.telegram },
    ],
    legal: [
      { name: "Terms & Conditions", href: "/terms" },
      { name: "Privacy Policy", href: "/privacy" },
      { name: "Refund Policy", href: "/refunds" },
      { name: "Disclaimer", href: "/disclaimer" },
    ],
  };

  return (
    <footer className="relative bg-[#020202] border-t border-white/5 pt-32 pb-12 overflow-hidden">
      {/* Dynamic Glows */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-blue-600/10 blur-[120px] rounded-full -translate-y-1/2 -z-10"></div>
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-purple-600/10 blur-[120px] rounded-full -mb-48 -mr-48 -z-10"></div>
      <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-pink-600/10 blur-[100px] rounded-full -mb-24 -ml-24 -z-10"></div>
      
      <div className="container mx-auto px-6 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-16 mb-24">
          {/* Brand Column */}
          <div className="space-y-10">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="w-12 h-12 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center shadow-2xl shadow-blue-600/20 group-hover:scale-110 transition-transform duration-500">
                <Zap className="w-7 h-7 text-white" fill="currentColor" />
              </div>
              <span className="text-2xl font-black tracking-tighter text-white uppercase">
                Boost<span className="text-blue-500">Pilot</span>
              </span>
            </Link>
            <p className="text-white/40 text-base leading-relaxed font-medium max-w-xs">
              {siteConfig.description}
            </p>
            <div className="flex items-center gap-4">
              {[
                { name: "Telegram", icon: Send, color: "hover:bg-blue-600", href: siteConfig.links.telegram },
                { name: "Twitter", icon: Twitter, color: "hover:bg-blue-400", href: siteConfig.links.twitter },
                { name: "Facebook", icon: Facebook, color: "hover:bg-blue-700", href: "#" },
                { name: "Instagram", icon: Instagram, color: "hover:bg-pink-600", href: "#" },
              ].map((social) => (
                <a 
                  key={social.name} 
                  href={social.href} 
                  aria-label={social.name}
                  className={`w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-white/40 ${social.color} hover:text-white transition-all duration-300 hover:scale-110 shadow-xl`}
                >
                  <social.icon className="w-5 h-5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {/* Links Columns */}
          <div>
            <h3 className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400 text-xs font-black uppercase tracking-[0.4em] mb-10">Platform</h3>
            <ul className="space-y-6">
              {footerLinks.platform.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="text-white/40 hover:text-white text-sm font-bold transition-all flex items-center gap-2 group">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 opacity-0 group-hover:opacity-100 transition-opacity"></span>
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400 text-xs font-black uppercase tracking-[0.4em] mb-10">Support</h3>
            <ul className="space-y-6">
              {footerLinks.company.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="text-white/40 hover:text-white text-sm font-bold transition-all flex items-center gap-2 group">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-500 opacity-0 group-hover:opacity-100 transition-opacity"></span>
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Column */}
          <div className="space-y-10">
            <h3 className="text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-orange-400 text-xs font-black uppercase tracking-[0.4em] mb-10">Contact Us</h3>
            <div className="space-y-6">
              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/[0.03] border border-white/5 hover:border-white/10 transition-colors group">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Mail className="w-5 h-5 text-blue-500" />
                </div>
                <div>
                  <div className="text-[10px] font-black text-white/50 uppercase tracking-widest mb-1">Email</div>
                  <div className="text-white/60 text-sm font-bold">{siteConfig.contact.email}</div>
                </div>
              </div>
              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/[0.03] border border-white/5 hover:border-white/10 transition-colors group">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <MapPin className="w-5 h-5 text-purple-500" />
                </div>
                <div>
                  <div className="text-[10px] font-black text-white/50 uppercase tracking-widest mb-1">Office</div>
                  <div className="text-white/60 text-sm font-bold leading-relaxed">{siteConfig.contact.address}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Legal & Compliance */}
        <div className="border-t border-white/5 pt-12 flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="flex flex-wrap justify-center md:justify-start gap-8">
            {footerLinks.legal.map((link) => (
              <Link key={link.name} href={link.href} className="text-white/50 hover:text-white text-[10px] font-black uppercase tracking-widest transition-colors">
                {link.name}
              </Link>
            ))}
          </div>
          <p className="text-white/50 text-[10px] font-black uppercase tracking-widest">
            &copy; {currentYear} {siteConfig.legal.entity}. All Rights Reserved.
          </p>
        </div>

        {/* Compliance Notice */}
        <div className="mt-12 text-center">
          <p className="text-white/50 text-[9px] font-bold uppercase tracking-[0.3em] leading-relaxed max-w-3xl mx-auto border-t border-white/[0.02] pt-8">
            BoostPilot is a social media growth automation platform. We are not affiliated with TikTok, Instagram, YouTube, Telegram, X, or Facebook. 
            All service logos are trademarks of their respective owners. Operating in compliance with Nigeria Data Protection Regulation (NDPR).
          </p>
        </div>
      </div>
    </footer>
  );
}
