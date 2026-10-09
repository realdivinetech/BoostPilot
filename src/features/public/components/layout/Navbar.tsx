"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";

import { Zap, Menu, X, ChevronRight } from "lucide-react";
import { cn } from "@/lib/shared/utils";

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const navLinks = [
    { name: "Home", href: "/" },
    { name: "Services", href: "/services" },
    { name: "How It Works", href: "/how-it-works" },
    { name: "About", href: "/about" },
    { name: "Contact", href: "/contact" },
  ];

  return (
    <nav
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300 border-b",
        scrolled
          ? "bg-black/80 backdrop-blur-lg border-white/10 py-3"
          : "bg-transparent border-transparent py-5"
      )}
    >
      <div className="container mx-auto px-6 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group">
          <div className="w-10 h-10 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20 group-hover:scale-110 transition-transform">
            <Zap className="w-6 h-6 text-white" fill="currentColor" />
          </div>
          <span className="text-xl font-black tracking-tighter text-white uppercase">
            Boost<span className="text-blue-500">Pilot</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              className={cn(
                "text-sm font-bold uppercase tracking-widest transition-colors hover:text-blue-500",
                pathname === link.href ? "text-blue-500" : "text-white/60"
              )}
            >
              {link.name}
            </Link>
          ))}
          <Link
            href="/miniapp"
            className="px-6 py-2.5 bg-white text-black text-xs font-black uppercase tracking-widest rounded-full hover:bg-blue-500 hover:text-white transition-all shadow-lg shadow-white/5 hover:shadow-blue-500/20"
          >
            Login
          </Link>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          className="md:hidden text-white p-2.5"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={isOpen ? "Close menu" : "Open menu"}
          aria-expanded={isOpen}
          aria-controls="mobile-menu"
        >
          {isOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>

      {/* Mobile Menu */}
      <div
        id="mobile-menu"
        className={cn(
          "fixed inset-0 bg-black z-40 md:hidden transition-[transform,visibility] duration-500 pt-24 px-6",
          isOpen ? "translate-x-0" : "translate-x-full invisible"
        )}
      >
        <div className="flex flex-col gap-6">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              onClick={() => setIsOpen(false)}
              className={cn(
                "text-2xl font-black uppercase tracking-tighter flex items-center justify-between group",
                pathname === link.href ? "text-blue-500" : "text-white"
              )}
            >
              {link.name}
              <ChevronRight className="opacity-0 group-hover:opacity-100 transition-opacity" />
            </Link>
          ))}
          <Link
            href="/miniapp"
            onClick={() => setIsOpen(false)}
            className="w-full py-6 bg-white text-black text-center text-sm font-black uppercase tracking-[0.2em] rounded-2xl shadow-xl"
          >
            Login
          </Link>
        </div>
      </div>
    </nav>
  );
}
