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
    <footer className="bg-[#050505] border-t border-white/5 pt-20 pb-10 overflow-hidden relative">
      {/* Background Decor */}
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-blue-600/5 blur-[120px] rounded-full -mb-48 -mr-48"></div>
      
      <div className="container mx-auto px-6 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
          {/* Brand Column */}
          <div className="space-y-6">
            <Link href="/" className="flex items-center gap-2 group">
              <div className="w-10 h-10 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20">
                <Zap className="w-6 h-6 text-white" fill="currentColor" />
              </div>
              <span className="text-xl font-black tracking-tighter text-white uppercase">
                Boost<span className="text-blue-500">Pilot</span>
              </span>
            </Link>
            <p className="text-white/40 text-sm leading-relaxed font-medium max-w-xs">
              {siteConfig.description}
            </p>
            <div className="flex items-center gap-4">
              <a href={siteConfig.links.telegram} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/40 hover:bg-blue-600 hover:text-white transition-all">
                <Send className="w-4 h-4" />
              </a>
              <a href={siteConfig.links.twitter} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/40 hover:bg-blue-400 hover:text-white transition-all">
                <Twitter className="w-4 h-4" />
              </a>
              <a href="#" className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/40 hover:bg-blue-700 hover:text-white transition-all">
                <Facebook className="w-4 h-4" />
              </a>
              <a href="#" className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/40 hover:bg-pink-600 hover:text-white transition-all">
                <Instagram className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Links Columns */}
          <div>
            <h4 className="text-white text-xs font-black uppercase tracking-[0.3em] mb-8">Platform</h4>
            <ul className="space-y-4">
              {footerLinks.platform.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="text-white/40 hover:text-blue-500 text-sm font-bold transition-colors">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white text-xs font-black uppercase tracking-[0.3em] mb-8">Support</h4>
            <ul className="space-y-4">
              {footerLinks.company.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="text-white/40 hover:text-blue-500 text-sm font-bold transition-colors">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Column */}
          <div className="space-y-6">
            <h4 className="text-white text-xs font-black uppercase tracking-[0.3em] mb-8">Contact Us</h4>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-blue-500 mt-0.5" />
                <span className="text-white/40 text-sm font-medium">{siteConfig.contact.email}</span>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-blue-500 mt-0.5" />
                <span className="text-white/40 text-sm font-medium leading-relaxed">
                  {siteConfig.contact.address}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Legal & Compliance */}
        <div className="border-t border-white/5 pt-10 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex flex-wrap justify-center md:justify-start gap-6">
            {footerLinks.legal.map((link) => (
              <Link key={link.name} href={link.href} className="text-white/20 hover:text-white text-[10px] font-black uppercase tracking-widest transition-colors">
                {link.name}
              </Link>
            ))}
          </div>
          <p className="text-white/20 text-[10px] font-black uppercase tracking-widest">
            &copy; {currentYear} {siteConfig.legal.entity}. All Rights Reserved.
          </p>
        </div>

        {/* Compliance Notice */}
        <div className="mt-8 text-center">
          <p className="text-white/10 text-[9px] font-bold uppercase tracking-widest leading-relaxed max-w-2xl mx-auto">
            BoostPilot is a social media growth automation platform. We are not affiliated with TikTok, Instagram, YouTube, Telegram, X, or Facebook. 
            All service logos are trademarks of their respective owners. Operating in compliance with Nigeria Data Protection Regulation (NDPR).
          </p>
        </div>
      </div>
    </footer>
  );
}
