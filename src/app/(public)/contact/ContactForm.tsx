'use client';

import { useState } from "react";
import { Send, CheckCircle2 } from "lucide-react";

type FormStatus = 'idle' | 'submitting' | 'success' | 'error';

const ERROR_COPY: Record<string, string> = {
  rate_limited: "Too many messages from your network. Please try again in a few minutes.",
  invalid_body: "Please fill in every field before sending.",
  invalid_email: "That email address doesn't look right.",
  submit_failed: "Something went wrong on our end. Please try again.",
};

export default function ContactForm() {
  const [status, setStatus] = useState<FormStatus>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === 'submitting') return;

    const form = e.currentTarget;
    const fd = new FormData(form);
    const payload = {
      name: String(fd.get('name') || ''),
      email: String(fd.get('email') || ''),
      subject: String(fd.get('subject') || ''),
      message: String(fd.get('message') || ''),
    };

    if (!payload.name.trim() || !payload.email.trim() || !payload.subject.trim() || !payload.message.trim()) {
      setStatus('error');
      setErrorMsg(ERROR_COPY.invalid_body);
      return;
    }

    setStatus('submitting');
    setErrorMsg('');

    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.ok) {
        setStatus('success');
        form.reset();
        return;
      }
      setStatus('error');
      setErrorMsg(ERROR_COPY[data.error] || ERROR_COPY.submit_failed);
    } catch {
      setStatus('error');
      setErrorMsg(ERROR_COPY.submit_failed);
    }
  }

  if (status === 'success') {
    return (
      <div className="relative z-10 flex flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-white/[0.02] p-12 text-center">
        <CheckCircle2 className="w-10 h-10 text-emerald-400" />
        <p className="text-white font-bold text-lg">Message sent</p>
        <p className="text-white/60 text-sm max-w-sm">We&apos;ve received your message and will get back to you at the email you provided, usually within 24 hours.</p>
        <button
          type="button"
          onClick={() => setStatus('idle')}
          className="mt-2 text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] hover:text-blue-300 transition-colors"
        >
          Send another
        </button>
      </div>
    );
  }

  return (
    <form className="relative z-10 space-y-8" onSubmit={handleSubmit} noValidate>
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="contact-name" className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] ml-2">Your Name</label>
            <input 
              id="contact-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              maxLength={200}
              placeholder="John Doe"
              className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4 text-white placeholder:text-white/70 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/40 transition-colors"
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="contact-email" className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] ml-2">Email Address</label>
            <input 
              id="contact-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={320}
              placeholder="john@example.com"
              className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4 text-white placeholder:text-white/70 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/40 transition-colors"
            />
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="contact-subject" className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] ml-2">Subject</label>
          <input 
            id="contact-subject"
            name="subject"
            type="text"
            required
            maxLength={300}
            placeholder="How can we help?"
            className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4 text-white placeholder:text-white/70 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/40 transition-colors"
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="contact-message" className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] ml-2">Message</label>
          <textarea 
            id="contact-message"
            name="message"
            rows={5}
            required
            maxLength={5000}
            placeholder="Write your message here..."
            className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-6 text-white placeholder:text-white/70 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/40 transition-colors resize-none"
          ></textarea>
        </div>
      </div>

      {status === 'error' && errorMsg && (
        <p role="alert" className="text-xs font-bold text-red-400 text-center">{errorMsg}</p>
      )}

      <button 
        type="submit" 
        disabled={status === 'submitting'}
        className="w-full py-6 bg-white text-black text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-blue-500 hover:text-white transition-all shadow-xl flex items-center justify-center gap-3 group active:scale-95 disabled:opacity-60 disabled:pointer-events-none"
      >
        {status === 'submitting' ? 'Sending...' : (
          <>
            Send Message <Send className="w-4 h-4 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
          </>
        )}
      </button>
    </form>
  );
}
