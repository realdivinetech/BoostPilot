'use client';

import { useState, useEffect } from 'react';
import Link from "next/link";
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, Users, ShoppingCart, Package, Server, 
  Ticket, Wallet, Percent, LineChart, FileDown, Shield, 
  Menu, X, Bell, Moon, Sun, LogOut, Coins, Zap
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
      className={`flex items-center gap-2.5 px-3 py-2 rounded-md transition-all ${
        active 
          ? 'bg-blue-600 text-primary-foreground shadow-sm shadow-blue-600/20' 
          : 'hover:bg-accent hover:text-accent-foreground text-muted-foreground'
      }`}
    >
      <Icon className={`h-4 w-4 ${active ? 'text-primary-foreground' : ''}`} />
      <span className="text-sm font-bold uppercase tracking-tight">{label}</span>
    </Link>
  );
}

export default function AdminLayout({ role, children, fxRates }: { role: string; children: React.ReactNode; fxRates: any[] }) {
  const { currency, setCurrency, setFxRates } = useCurrency();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (fxRates && fxRates.length > 0) {
      setFxRates(fxRates);
    }
  }, [fxRates, setFxRates]);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('theme') as 'light' | 'dark') || 'dark';
    }
    return 'dark';
  });
  const pathname = usePathname();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    document.documentElement.classList.toggle('dark', newTheme === 'dark');
  };

  const navItems = [
    { href: '/admin', icon: LayoutDashboard, label: 'Dashboard', permission: 'dashboard' },
    { href: '/admin/users', icon: Users, label: 'Users', permission: 'users' },
    { href: '/admin/orders', icon: ShoppingCart, label: 'Orders', permission: 'orders' },
    { href: '/admin/services', icon: Package, label: 'Services', permission: 'services' },
    { href: '/admin/providers', icon: Server, label: 'Providers', permission: 'providers' },
    { href: '/admin/tickets', icon: Ticket, label: 'Tickets', permission: 'tickets' },
    { href: '/admin/announcements', icon: Bell, label: 'Announcements', permission: 'announcements' },
    { href: '/admin/deposits', icon: Wallet, label: 'Deposits', permission: 'deposits' },
    { href: '/admin/promotions', icon: Percent, label: 'Promotions', permission: 'promotions' },
    { href: '/admin/fx', icon: LineChart, label: 'FX', permission: 'fx' },
    { href: '/admin/gateways', icon: Zap, label: 'Gateways', permission: 'gateways' },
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
      <aside className="hidden md:flex md:w-56 border-r bg-card flex-col flex-shrink-0">
        <div className="p-3 flex flex-col gap-1.5 h-full">
          <div className="flex items-center gap-2 px-2 py-2.5 border-b mb-1.5">
            <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-600/20">
              <Package className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-black tracking-tight uppercase text-base">BoostPilot</span>
          </div>
          <div className="flex-1 overflow-y-auto space-y-0.5 no-scrollbar">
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
          <div className="pt-2 border-t space-y-0.5">
            <div className="px-2 py-1.5 flex items-center gap-2 group">
              <Coins className="h-3.5 w-3.5 text-muted-foreground group-hover:text-blue-500 transition-colors" />
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="flex-1 bg-transparent text-xs font-medium text-muted-foreground outline-none cursor-pointer hover:text-foreground transition-colors appearance-none"
              >
                <option value="NGN">NGN (₦)</option>
                <option value="USD">USD ($)</option>
                {fxRates.filter(r => r.target_currency !== 'NGN' && r.target_currency !== 'USD').map(r => (
                  <option key={r.target_currency} value={r.target_currency}>
                    {r.target_currency}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={toggleTheme}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent text-muted-foreground transition-all"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Dark Mode</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Light Mode</span>
                </>
              )}
            </button>
            <button className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-red-500/10 text-red-500 transition-all">
              <LogOut className="h-3.5 w-3.5" />
              <span className="text-xs font-medium">Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-3 border-b bg-card">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center">
              <Package className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-black tracking-tight uppercase text-base">BoostPilot</span>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
        </header>

        {/* Mobile Drawer */}
        {isMobileMenuOpen && (
          <>
            <div 
              className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] animate-in fade-in duration-300"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <aside className="md:hidden fixed left-0 top-0 h-full w-[280px] bg-card border-r z-[70] animate-in slide-in-from-left duration-300 flex flex-col">
              <div className="p-4 flex items-center justify-between border-b mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                    <Package className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <span className="font-black tracking-tight uppercase">Admin</span>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(false)}>
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <nav className="flex-1 overflow-y-auto p-4 flex flex-col gap-1">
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
              <div className="p-4 border-t space-y-2 bg-muted/30">
                <div className="flex items-center gap-2 px-3 py-2 bg-background/50 rounded-lg border">
                  <Coins className="h-4 w-4 text-blue-500" />
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="flex-1 bg-transparent text-sm font-bold uppercase tracking-widest outline-none cursor-pointer text-foreground"
                  >
                    <option value="NGN" className="bg-background text-foreground">NGN (₦)</option>
                    <option value="USD" className="bg-background text-foreground">USD ($)</option>
                    {fxRates.filter(r => r.target_currency !== 'NGN' && r.target_currency !== 'USD').map(r => (
                      <option key={r.target_currency} value={r.target_currency} className="bg-background text-foreground">
                        {r.target_currency}
                      </option>
                    ))}
                  </select>
                </div>
                <Button variant="outline" size="sm" className="w-full gap-2 justify-start" asChild>
                  <Link href="/api/export/transactions">
                    <FileDown className="h-4 w-4" /> Export CSV
                  </Link>
                </Button>
                <form action="/auth/signout" method="post" className="w-full">
                  <Button type="submit" variant="destructive" size="sm" className="w-full gap-2 justify-start">
                    <LogOut className="h-4 w-4" /> Sign Out
                  </Button>
                </form>
              </div>
            </aside>
          </>
        )}

        <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-background/50">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
