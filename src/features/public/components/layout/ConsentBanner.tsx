"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Shield, X } from "lucide-react";
import { siteConfig } from "@/config/site";

export function ConsentBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem("boostpilot-consent");
    if (!consent) {
      const timer = setTimeout(() => setShow(true), 2000);
      return () => clearTimeout(timer);
    }
  }, []);

  const accept = () => {
    localStorage.setItem("boostpilot-consent", "true");
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-6 left-6 right-6 z-[100] animate-in slide-in-from-bottom-10 duration-500">
      <div className="max-w-4xl mx-auto bg-black/90 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-2xl shadow-blue-600/10">
        <div className="flex flex-col md:flex-row items-center gap-6">
          <div className="w-12 h-12 rounded-xl bg-blue-600/20 flex items-center justify-center shrink-0">
            <Shield className="w-6 h-6 text-blue-500" />
          </div>
          
          <div className="flex-1 text-center md:text-left">
            <h4 className="text-white text-sm font-black uppercase tracking-widest mb-1">Privacy & Terms</h4>
            <p className="text-white/40 text-xs font-medium leading-relaxed">
              By using {siteConfig.name}, you agree to our{" "}
              <Link href="/terms" className="text-blue-500 hover:underline">Terms & Conditions</Link>{" "}
              and{" "}
              <Link href="/privacy" className="text-blue-500 hover:underline">Privacy Policy</Link>. 
              We use cookies to improve your experience and for NDPR compliance.
            </p>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <button
              type="button"
              onClick={accept}
              className="flex-1 md:flex-none min-h-[44px] px-8 py-3 bg-white text-black text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-blue-500 hover:text-white transition-all shadow-lg active:scale-95"
            >
              I Accept
            </button>
            <button
              type="button"
              onClick={() => setShow(false)}
              aria-label="Dismiss privacy notice"
              className="p-3 text-white/50 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
