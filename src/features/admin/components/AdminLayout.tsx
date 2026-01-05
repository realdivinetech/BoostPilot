'use client';

import { useState, useEffect } from 'react';
import Link from "next/link";
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, Users, ShoppingCart, Package, Server, 
  Ticket, Wallet, Percent, LineChart, FileDown, Shield, 
  Menu, X, Bell, Moon, Sun, LogOut 
} from "lucide-react";
import { Button } from "@/components/ui/button";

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
      className={`flex items-center gap-2 px-2 py-1.5 rounded-md transition-all ${
        active 
          ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20' 
          : 'hover:bg-accent hover:text-accent-foreground text-muted-foreground'
      }`}
    >
      <Icon className={`h-3.5 w-3.5 ${active ? 'text-white' : ''}`} />
      <span className="text-xs font-medium">{label}</span>
    </Link>
  );
}

export default function AdminLayout({ role, children }: { role: string; children: React.ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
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
      <aside className="hidden md:flex md:w-64 border-r bg-card flex-col flex-shrink-0">
        <div className="p-4 flex flex-col gap-2 h-full">
          <div className="flex items-center gap-2 px-2 py-3 border-b mb-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-600/20">
              <Package className="h-5 w-5 text-white" />
            </div>
            <span className="font-black tracking-tight uppercase text-lg">BoostPilot</span>
          </div>
          <nav className="flex flex-col gap-1 overflow-y-auto pr-2 custom-scrollbar">
            {navItems.map((item) => (
              checkAccess(item.permission, item.isOwnerOnly) && (
                <NavItem 
                  key={item.href} 
                  {...item} 
                  active={pathname === item.href} 
                />
              )
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-2 pt-4 border-t">
            <Button variant="outline" size="sm" className="w-full gap-2 justify-start" asChild>
              <Link href="/api/export/transactions">
                <FileDown className="h-4 w-4" /> Export CSV
              </Link>
            </Button>
            <Button variant="ghost" size="sm" className="w-full gap-2 justify-start" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </Button>
            <form action="/auth/signout" method="post" className="w-full">
              <Button type="submit" variant="destructive" size="sm" className="w-full gap-2 justify-start">
                <LogOut className="h-4 w-4" /> Sign Out
              </Button>
            </form>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 relative overflow-y-auto">
        {/* Mobile Header */}
        <header className="md:hidden border-b px-4 py-3 flex items-center justify-between bg-card/80 backdrop-blur-xl sticky top-0 z-50">
          <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-blue-600 rounded flex items-center justify-center">
              <Package className="h-4 w-4 text-white" />
            </div>
            <span className="font-black tracking-tight uppercase text-sm">BoostPilot</span>
          </div>
          <Button variant="ghost" size="icon" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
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
                    <Package className="h-5 w-5 text-white" />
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

        <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full animate-in fade-in slide-in-from-bottom-2 duration-500">
          {children}
        </main>
      </div>
    </div>
  );
}
