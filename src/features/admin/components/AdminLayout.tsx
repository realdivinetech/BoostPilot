'use client';

import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import Link from "next/link";
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, Users, ShoppingCart, Package, Server, 
  Ticket, Wallet, Percent, LineChart, FileDown, Shield, 
  Menu, X, Bell, Moon, Sun, LogOut, Coins, Zap, Image as ImageIcon,
  ChevronDown
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrency } from '../context/CurrencyContext';

interface NavItemProps {
  href: string;
  icon: React.ElementType;
  label: string;
  active?: boolean;
  onClick?: () => void;
}

function NavItem({ href, icon: Icon, label, active, onClick }: NavItemProps) {
  return (
    <Link 
      href={href} 
      onClick={onClick}
      className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 ${
        active 
          ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-[1.02]' 
          : 'hover:bg-accent hover:text-accent-foreground text-muted-foreground hover:translate-x-1'
      }`}
    >
      <Icon className={`h-4 w-4 ${active ? 'text-primary-foreground' : 'text-muted-foreground'}`} />
      <span className="text-[11px] font-black uppercase tracking-widest">{label}</span>
    </Link>
  );
}

// Theme is kept in an external store so the server snapshot ("dark") and the
// client snapshot can differ without a hydration mismatch. `bp_theme` is the
// key the rest of the site uses (pre-paint script in the root layout), so it
// wins over the legacy `theme` key to keep both surfaces in sync.
const THEME_KEY = 'theme';
const BP_THEME_KEY = 'bp_theme';
const themeListeners = new Set<() => void>();

function readTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'dark';
  const stored = window.localStorage.getItem(BP_THEME_KEY) ?? window.localStorage.getItem(THEME_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readServerTheme(): 'light' | 'dark' {
  return 'dark';
}

function subscribeTheme(onStoreChange: () => void) {
  themeListeners.add(onStoreChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_KEY || event.key === BP_THEME_KEY || event.key === null) onStoreChange();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    themeListeners.delete(onStoreChange);
    window.removeEventListener('storage', onStorage);
  };
}

export default function AdminLayout({ role, children, fxRates }: { role: string; children: React.ReactNode; fxRates: any[] }) {
  const { currency, setCurrency, setFxRates } = useCurrency();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (fxRates && fxRates.length > 0) {
      setFxRates(fxRates);
    }
  }, [fxRates, setFxRates]);

  const pathname = usePathname();

  const theme = useSyncExternalStore(subscribeTheme, readTheme, readServerTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileMenuOpen]);

  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const drawerOpenerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isMobileMenuOpen) {
      drawerOpenerRef.current = document.activeElement as HTMLElement | null;
      drawerCloseRef.current?.focus();
    } else if (drawerOpenerRef.current) {
      drawerOpenerRef.current.focus();
      drawerOpenerRef.current = null;
    }
  }, [isMobileMenuOpen]);

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    window.localStorage.setItem(THEME_KEY, newTheme);
    window.localStorage.setItem(BP_THEME_KEY, newTheme);
    themeListeners.forEach((listener) => listener());
  };

  const navItems = [
    { href: '/admin', icon: LayoutDashboard, label: 'Dashboard', permission: 'dashboard' },
    { href: '/admin/reports', icon: LineChart, label: 'Reports', permission: 'dashboard' },
    { href: '/admin/users', icon: Users, label: 'Users', permission: 'users' },
    { href: '/admin/orders', icon: ShoppingCart, label: 'Orders', permission: 'orders' },
    { href: '/admin/services', icon: Package, label: 'Services', permission: 'services' },
    { href: '/admin/providers', icon: Server, label: 'Providers', permission: 'providers' },
    { href: '/admin/tickets', icon: Ticket, label: 'Tickets', permission: 'tickets' },
    { href: '/admin/announcements', icon: Bell, label: 'Announcements', permission: 'announcements' },
    { href: '/admin/deposits', icon: Wallet, label: 'Deposits', permission: 'deposits' },
    { href: '/admin/promotions', icon: Percent, label: 'Promotions', permission: 'promotions' },
    { href: '/admin/fx', icon: LineChart, label: 'FX', permission: 'fx' },
    { href: '/admin/referrals', icon: Users, label: 'Referrals', permission: 'fx' },
    { href: '/admin/gateways', icon: Zap, label: 'Gateways', permission: 'gateways' },
    { href: '/admin/media', icon: ImageIcon, label: 'Media Library', permission: 'services' },
    { href: '/admin/roles', icon: Shield, label: 'Roles', permission: 'owner', isOwnerOnly: true },
  ];

  const checkAccess = (permission: string, isOwnerOnly?: boolean) => {
    if (isOwnerOnly) return role === 'owner';
    switch (permission) {
      case 'providers': return role === 'owner' || role === 'admin';
      case 'services': return role === 'owner' || role === 'admin';
      case 'promotions': return role === 'owner' || role === 'admin';
      case 'notifications': return role === 'owner' || role === 'admin';
      case 'fx': return role === 'owner' || role === 'admin';
      case 'gateways': return role === 'owner' || role === 'admin';
      case 'deposits': return role === 'owner' || role === 'admin' || role === 'finance' || role === 'moderator' || role === 'support';
      case 'orders': return role !== null && role !== 'viewer';
      case 'users': return role !== null && role !== 'viewer';
      case 'tickets': return role !== null && role !== 'viewer';
      case 'dashboard': return role === 'owner' || role === 'admin' || role === 'analyst';
      default: return role !== null;
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 border-r bg-card flex-col flex-shrink-0 h-screen sticky top-0">
        <div className="p-4 flex flex-col gap-2 h-full">
          <div className="flex items-center gap-3 px-3 py-4 border-b mb-4">
            <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
              <Package className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-black tracking-tight uppercase text-lg text-foreground">BoostPilot</span>
          </div>
          <div className="flex-1 overflow-y-auto space-y-1 no-scrollbar px-1">
            {navItems.map((item) => (
              checkAccess(item.permission, item.isOwnerOnly) && (
                <NavItem 
                  key={item.href}
                  {...item}
                  active={pathname === item.href}
                />
              )
            ))}
          </div>
          <div className="pt-4 border-t space-y-2">
            <div className="relative group px-1">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none">
                <Coins className="h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
              </div>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                aria-label="Display currency"
                className="w-full bg-muted/50 hover:bg-muted border border-transparent hover:border-border rounded-xl pl-10 pr-10 py-2.5 text-[11px] font-black uppercase tracking-widest text-muted-foreground focus:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer transition-all appearance-none"
              >
                <option value="NGN">NGN (₦)</option>
                <option value="USD">USD ($)</option>
                {fxRates.filter(r => r.target_currency !== 'NGN' && r.target_currency !== 'USD').map(r => (
                  <option key={r.target_currency} value={r.target_currency}>
                    {r.target_currency}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-accent text-muted-foreground hover:text-foreground transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-4 w-4" aria-hidden="true" />
                  <span className="text-[11px] font-black uppercase tracking-widest">Dark Mode</span>
                </>
              ) : (
                <>
                  <Sun className="h-4 w-4" aria-hidden="true" />
                  <span className="text-[11px] font-black uppercase tracking-widest">Light Mode</span>
                </>
              )}
            </button>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-destructive/10 text-destructive transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="text-[11px] font-black uppercase tracking-widest">Logout</span>
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-4 border-b bg-card/80 backdrop-blur-md sticky top-0 z-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
              <Package className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-black tracking-tight uppercase text-lg text-foreground">BoostPilot</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="h-10 w-10 rounded-xl hover:bg-accent transition-colors"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5 text-yellow-500" aria-hidden="true" /> : <Moon className="h-5 w-5 text-blue-600" aria-hidden="true" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={isMobileMenuOpen}
              title="Open navigation menu"
              className="h-10 w-10 rounded-xl hover:bg-accent transition-colors"
            >
              <Menu className="h-6 w-6" aria-hidden="true" />
            </Button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {isMobileMenuOpen && (
          <>
            <div 
              className="md:hidden fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[60] animate-in fade-in duration-300"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Admin navigation"
              className="md:hidden fixed left-0 top-0 h-full w-[300px] bg-card border-r z-[70] animate-in slide-in-from-left duration-300 flex flex-col shadow-2xl"
            >
              <div className="p-6 flex items-center justify-between border-b mb-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-xl shadow-primary/30">
                    <Package className="h-6 w-6 text-primary-foreground" />
                  </div>
                  <span className="font-black tracking-tight uppercase text-xl text-foreground">Admin</span>
                </div>
                <Button
                  type="button"
                  ref={drawerCloseRef}
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  title="Close navigation menu"
                  className="h-11 w-11 rounded-xl"
                >
                  <X className="h-6 w-6" aria-hidden="true" />
                </Button>
              </div>
              <nav className="flex-1 overflow-y-auto p-4 flex flex-col gap-1 no-scrollbar">
                {navItems.map((item) => (
                  checkAccess(item.permission, item.isOwnerOnly) && (
                    <NavItem 
                      key={item.href} 
                      {...item} 
                      active={pathname === item.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                    />
                  )
                ))}
              </nav>
              <div className="p-6 border-t space-y-4 bg-muted/20">
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none">
                    <Coins className="h-5 w-5 text-primary" />
                  </div>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    aria-label="Display currency"
                    className="w-full bg-background border rounded-xl pl-12 pr-10 py-3.5 text-[13px] font-black uppercase tracking-widest outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer text-foreground shadow-sm appearance-none"
                  >
                    <option value="NGN">NGN (₦)</option>
                    <option value="USD">USD ($)</option>
                    {fxRates.filter(r => r.target_currency !== 'NGN' && r.target_currency !== 'USD').map(r => (
                      <option key={r.target_currency} value={r.target_currency}>
                        {r.target_currency}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" size="sm" className="h-12 gap-2 rounded-xl font-black uppercase text-[10px] tracking-widest" asChild>
                    <Link href="/api/export/transactions">
                      <FileDown className="h-4 w-4" /> Export
                    </Link>
                  </Button>
                  <form action="/auth/signout" method="post" className="w-full">
                    <Button type="submit" variant="destructive" size="sm" className="w-full h-12 gap-2 rounded-xl font-black uppercase text-[10px] tracking-widest">
                      <LogOut className="h-4 w-4" /> Sign Out
                    </Button>
                  </form>
                </div>
              </div>
            </aside>
          </>
        )}

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 bg-muted/30 scroll-smooth">
          <div className="max-w-[1400px] mx-auto bp-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
