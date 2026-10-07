'use client';

import { Send } from "lucide-react";

export default function ContactForm() {
  return (
    <form className="relative z-10 space-y-8" onSubmit={(e) => e.preventDefault()}>
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="contact-name" className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] ml-2">Your Name</label>
            <input 
              id="contact-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="John Doe"
              className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4 text-white placeholder:text-white/40 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/40 transition-colors"
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="contact-email" className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] ml-2">Email Address</label>
            <input 
              id="contact-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="john@example.com"
              className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4 text-white placeholder:text-white/40 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/40 transition-colors"
            />
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="contact-subject" className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] ml-2">Subject</label>
          <input 
            id="contact-subject"
            name="subject"
            type="text"
            placeholder="How can we help?"
            className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4 text-white placeholder:text-white/40 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/40 transition-colors"
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="contact-message" className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] ml-2">Message</label>
          <textarea 
            id="contact-message"
            name="message"
            rows={5}
            placeholder="Write your message here..."
            className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-6 text-white placeholder:text-white/40 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/40 transition-colors resize-none"
          ></textarea>
        </div>
      </div>

      <button type="submit" className="w-full py-6 bg-white text-black text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-blue-500 hover:text-white transition-all shadow-xl flex items-center justify-center gap-3 group active:scale-95">
        Send Message <Send className="w-4 h-4 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
      </button>
    </form>
  );
}
