import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Link from "next/link";
import { LayoutDashboard, Users, ShoppingCart, Package, Server, Ticket, Wallet, Percent, LineChart, FileDown, Shield, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAdminContext, canAccess } from "@/utils/auth";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "BoostPilot Admin",
  description: "Admin Dashboard for BoostPilot",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { role } = await getAdminContext()
  return (
    <html lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var stored = localStorage.getItem('bp_theme');
                  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                  var theme = stored || (prefersDark ? 'dark' : 'light');
                  if (theme === 'dark') document.documentElement.classList.add('dark');
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className={inter.className}>
        <div className="min-h-screen bg-background text-foreground flex">
          <aside className="hidden md:flex md:w-64 border-r bg-card">
            <div className="w-full p-4 flex flex-col gap-2">
              <div className="flex items-center gap-2 px-2 py-3">
                <LayoutDashboard className="h-5 w-5" />
                <span className="font-semibold">BoostPilot Admin</span>
              </div>
              <nav className="mt-2 flex flex-col">
                {canAccess(role, 'dashboard') && (
                  <Link href="/" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                    <LayoutDashboard className="h-4 w-4" /> <span>Dashboard</span>
                  </Link>
                )}
                {canAccess(role, 'users') && (
                  <Link href="/users" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                    <Users className="h-4 w-4" /> <span>Users</span>
                  </Link>
                )}
                {canAccess(role, 'orders') && (
                  <Link href="/orders" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                    <ShoppingCart className="h-4 w-4" /> <span>Orders</span>
                  </Link>
                )}
                {canAccess(role, 'services') && (
                  <Link href="/services" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                    <Package className="h-4 w-4" /> <span>Services</span>
                  </Link>
                )}
                {canAccess(role, 'providers') && (
                  <Link href="/providers" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                    <Server className="h-4 w-4" /> <span>Providers</span>
                  </Link>
                )}
                {canAccess(role, 'tickets') && (
                  <Link href="/tickets" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                    <Ticket className="h-4 w-4" /> <span>Tickets</span>
                  </Link>
                )}
                {canAccess(role, 'deposits') && (
                  <Link href="/deposits" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                    <Wallet className="h-4 w-4" /> <span>Deposits</span>
                  </Link>
                )}
                {canAccess(role, 'promotions') && (
                  <Link href="/promotions" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                    <Percent className="h-4 w-4" /> <span>Promotions</span>
                  </Link>
                )}
                {canAccess(role, 'fx') && (
                  <Link href="/fx" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                    <LineChart className="h-4 w-4" /> <span>FX</span>
                  </Link>
                )}
                {canAccess(role, 'notifications') && (
                  <Link href="/notifications" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                    <Ticket className="h-4 w-4" /> <span>Notifications</span>
                  </Link>
                )}
                {role === 'owner' && (
                  <Link href="/roles" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                    <Shield className="h-4 w-4" /> <span>Roles</span>
                  </Link>
                )}
              </nav>
              <div className="mt-auto">
                {canAccess(role, 'deposits') && (
                  <Link href="/api/export/transactions" className="flex items-center gap-2 px-3 py-2 rounded-md border hover:bg-accent hover:text-accent-foreground">
                    <FileDown className="h-4 w-4" /> <span>Export CSV</span>
                  </Link>
                )}
                <Button id="bp-theme-toggle" className="mt-2 w-full" variant="secondary" type="button">
                  Toggle Theme
                </Button>
                {!!role && (
                  <form action="/auth/signout" method="post" className="mt-2">
                    <Button type="submit" className="w-full" variant="destructive">
                      Sign Out
                    </Button>
                  </form>
                )}
              </div>
            </div>
          </aside>
          <div className="flex-1 flex flex-col">
            <header className="md:hidden border-b px-4 py-3 flex items-center justify-between bp-gradient-header">
              <button id="bp-mobile-menu" className="p-2 rounded-md border flex items-center gap-2" type="button">
                <Menu className="h-4 w-4" /> <span className="text-sm">Menu</span>
              </button>
              <span className="font-semibold">BoostPilot Admin</span>
              <Button id="bp-theme-toggle" variant="secondary" size="sm" type="button">
                Toggle Theme
              </Button>
            </header>
            {/* Mobile Drawer */}
            <div id="bp-mobile-backdrop" className="md:hidden fixed inset-0 bg-black/50 hidden"></div>
            <aside id="bp-mobile-drawer" className="md:hidden fixed left-0 top-0 h-full w-72 border-r bg-card -translate-x-full transition-transform">
              <div className="w-full p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between px-2 py-3">
                  <div className="flex items-center gap-2">
                    <LayoutDashboard className="h-5 w-5" />
                    <span className="font-semibold">Navigation</span>
                  </div>
                  <button id="bp-mobile-close" className="p-2 rounded-md hover:bg-accent" type="button">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <nav className="mt-2 flex flex-col">
                  {canAccess(role, 'dashboard') && (
                    <Link href="/" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                      <LayoutDashboard className="h-4 w-4" /> <span>Dashboard</span>
                    </Link>
                  )}
                  {canAccess(role, 'users') && (
                    <Link href="/users" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                      <Users className="h-4 w-4" /> <span>Users</span>
                    </Link>
                  )}
                  {canAccess(role, 'orders') && (
                    <Link href="/orders" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                      <ShoppingCart className="h-4 w-4" /> <span>Orders</span>
                    </Link>
                  )}
                  {canAccess(role, 'services') && (
                    <Link href="/services" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                      <Package className="h-4 w-4" /> <span>Services</span>
                    </Link>
                  )}
                  {canAccess(role, 'providers') && (
                    <Link href="/providers" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                      <Server className="h-4 w-4" /> <span>Providers</span>
                    </Link>
                  )}
                  {canAccess(role, 'tickets') && (
                    <Link href="/tickets" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                      <Ticket className="h-4 w-4" /> <span>Tickets</span>
                    </Link>
                  )}
                  {canAccess(role, 'deposits') && (
                    <Link href="/deposits" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                      <Wallet className="h-4 w-4" /> <span>Deposits</span>
                    </Link>
                  )}
                  {canAccess(role, 'promotions') && (
                    <Link href="/promotions" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                      <Percent className="h-4 w-4" /> <span>Promotions</span>
                    </Link>
                  )}
                  {canAccess(role, 'fx') && (
                    <Link href="/fx" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                      <LineChart className="h-4 w-4" /> <span>FX</span>
                    </Link>
                  )}
                  {canAccess(role, 'notifications') && (
                    <Link href="/notifications" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                      <Ticket className="h-4 w-4" /> <span>Notifications</span>
                    </Link>
                  )}
                  {role === 'owner' && (
                    <Link href="/roles" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground">
                      <Shield className="h-4 w-4" /> <span>Roles</span>
                    </Link>
                  )}
                </nav>
                <div className="mt-auto">
                  {canAccess(role, 'deposits') && (
                    <Link href="/api/export/transactions" className="flex items-center gap-2 px-3 py-2 rounded-md border hover:bg-accent hover:text-accent-foreground">
                      <FileDown className="h-4 w-4" /> <span>Export CSV</span>
                    </Link>
                  )}
                  <Button id="bp-theme-toggle" className="mt-2 w-full" variant="secondary" type="button">
                    Toggle Theme
                  </Button>
                  {!!role && (
                    <form action="/auth/signout" method="post" className="mt-2">
                      <Button type="submit" className="w-full" variant="destructive">
                        Sign Out
                      </Button>
                    </form>
                  )}
                </div>
              </div>
            </aside>
            <main className="p-6">{children}</main>
          </div>
        </div>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var btns = document.querySelectorAll('#bp-theme-toggle');
                btns.forEach(function(btn){
                  btn.addEventListener('click', function() {
                    var html = document.documentElement;
                    var isDark = html.classList.toggle('dark');
                    try {
                      localStorage.setItem('bp_theme', isDark ? 'dark' : 'light');
                    } catch (e) {}
                  });
                })
                var openBtn = document.getElementById('bp-mobile-menu');
                var closeBtn = document.getElementById('bp-mobile-close');
                var drawer = document.getElementById('bp-mobile-drawer');
                var backdrop = document.getElementById('bp-mobile-backdrop');
                function openDrawer(){
                  drawer.classList.remove('-translate-x-full');
                  drawer.classList.add('translate-x-0');
                  backdrop.classList.remove('hidden');
                }
                function closeDrawer(){
                  drawer.classList.add('-translate-x-full');
                  drawer.classList.remove('translate-x-0');
                  backdrop.classList.add('hidden');
                }
                if (openBtn) openBtn.addEventListener('click', openDrawer);
                if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
                if (backdrop) backdrop.addEventListener('click', closeDrawer);
                var toastRoot = document.querySelector('.bp-toast');
                if (!toastRoot) {
                  toastRoot = document.createElement('div');
                  toastRoot.className = 'bp-toast';
                  document.body.appendChild(toastRoot);
                }
                window.bpToast = {
                  show: function(message, type) {
                    try {
                      var el = document.createElement('div');
                      el.className = 'bp-toast-item ' + (type || 'info');
                      el.innerHTML = '<span>' + String(message || '') + '</span>';
                      toastRoot.appendChild(el);
                      setTimeout(function(){ el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; }, 2800);
                      setTimeout(function(){ if (el.parentNode) el.parentNode.removeChild(el); }, 3200);
                    } catch (e) {}
                  }
                }
              })();
            `,
          }}
        />
      </body>
    </html>
  );
}
