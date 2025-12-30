import Link from "next/link";
import { LayoutDashboard, Users, ShoppingCart, Package, Server, Ticket, Wallet, Percent, LineChart, FileDown, Shield, Menu, X, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAdminContext, canAccess } from "@/utils/auth";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { role } = await getAdminContext();
  
  return (
    <div className="min-h-screen bg-background text-foreground flex">
      <aside className="hidden md:flex md:w-64 border-r bg-card">
        <div className="w-full p-4 flex flex-col gap-2">
          <div className="flex items-center gap-2 px-2 py-3 border-b mb-2">
            <LayoutDashboard className="h-5 w-5 text-blue-500" />
            <span className="font-black tracking-tight uppercase">BoostPilot</span>
          </div>
          <nav className="flex flex-col gap-1">
            {canAccess(role, 'dashboard') && (
              <Link href="/admin" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors">
                <LayoutDashboard className="h-4 w-4" /> <span className="text-sm font-medium">Dashboard</span>
              </Link>
            )}
            {canAccess(role, 'users') && (
              <Link href="/admin/users" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors">
                <Users className="h-4 w-4" /> <span className="text-sm font-medium">Users</span>
              </Link>
            )}
            {canAccess(role, 'orders') && (
              <Link href="/admin/orders" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors">
                <ShoppingCart className="h-4 w-4" /> <span className="text-sm font-medium">Orders</span>
              </Link>
            )}
            {canAccess(role, 'services') && (
              <Link href="/admin/services" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors">
                <Package className="h-4 w-4" /> <span className="text-sm font-medium">Services</span>
              </Link>
            )}
            {canAccess(role, 'providers') && (
              <Link href="/admin/providers" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors">
                <Server className="h-4 w-4" /> <span className="text-sm font-medium">Providers</span>
              </Link>
            )}
            {canAccess(role, 'tickets') && (
              <Link href="/admin/tickets" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors">
                <Ticket className="h-4 w-4" /> <span className="text-sm font-medium">Tickets</span>
              </Link>
            )}
            {canAccess(role, 'announcements') && (
              <Link href="/admin/announcements" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors">
                <Bell className="h-4 w-4" /> <span className="text-sm font-medium">Announcements</span>
              </Link>
            )}
            {canAccess(role, 'deposits') && (
              <Link href="/admin/deposits" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors">
                <Wallet className="h-4 w-4" /> <span className="text-sm font-medium">Deposits</span>
              </Link>
            )}
            {canAccess(role, 'promotions') && (
              <Link href="/admin/promotions" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors">
                <Percent className="h-4 w-4" /> <span className="text-sm font-medium">Promotions</span>
              </Link>
            )}
            {canAccess(role, 'fx') && (
              <Link href="/admin/fx" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors">
                <LineChart className="h-4 w-4" /> <span className="text-sm font-medium">FX</span>
              </Link>
            )}
            {role === 'owner' && (
              <Link href="/admin/roles" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors">
                <Shield className="h-4 w-4" /> <span className="text-sm font-medium">Roles</span>
              </Link>
            )}
          </nav>
          <div className="mt-auto flex flex-col gap-2">
            <Link href="/api/export/transactions" className="flex items-center gap-2 px-3 py-2 rounded-md border hover:bg-accent hover:text-accent-foreground transition-colors">
              <FileDown className="h-4 w-4" /> <span className="text-sm font-medium">Export CSV</span>
            </Link>
            <Button id="bp-theme-toggle" className="w-full" variant="secondary" type="button">
              Toggle Theme
            </Button>
            {!!role && (
              <form action="/auth/signout" method="post">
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
          <span className="font-black tracking-tight uppercase">BoostPilot</span>
          <Button id="bp-theme-toggle" variant="secondary" size="sm" type="button">
            Toggle Theme
          </Button>
        </header>
        {/* Mobile Drawer */}
        <div id="bp-mobile-backdrop" className="md:hidden fixed inset-0 bg-black/50 hidden z-50"></div>
        <aside id="bp-mobile-drawer" className="md:hidden fixed left-0 top-0 h-full w-72 border-r bg-card -translate-x-full transition-transform z-[60]">
          <div className="w-full p-4 flex flex-col gap-2 h-full">
            <div className="flex items-center justify-between px-2 py-3 border-b mb-2">
              <div className="flex items-center gap-2">
                <LayoutDashboard className="h-5 w-5 text-blue-500" />
                <span className="font-black tracking-tight uppercase">Navigation</span>
              </div>
              <button id="bp-mobile-close" className="p-2 rounded-md hover:bg-accent" type="button">
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex flex-col gap-1 overflow-y-auto flex-1">
              <Link href="/admin" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent">
                <LayoutDashboard className="h-4 w-4" /> <span>Dashboard</span>
              </Link>
              <Link href="/admin/users" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent">
                <Users className="h-4 w-4" /> <span>Users</span>
              </Link>
              <Link href="/admin/orders" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent">
                <ShoppingCart className="h-4 w-4" /> <span>Orders</span>
              </Link>
              <Link href="/admin/services" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent">
                <Package className="h-4 w-4" /> <span>Services</span>
              </Link>
              <Link href="/admin/providers" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent">
                <Server className="h-4 w-4" /> <span>Providers</span>
              </Link>
              <Link href="/admin/tickets" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent">
                <Ticket className="h-4 w-4" /> <span>Tickets</span>
              </Link>
              <Link href="/admin/announcements" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent">
                <Bell className="h-4 w-4" /> <span>Announcements</span>
              </Link>
              <Link href="/admin/deposits" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent">
                <Wallet className="h-4 w-4" /> <span>Deposits</span>
              </Link>
              <Link href="/admin/promotions" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent">
                <Percent className="h-4 w-4" /> <span>Promotions</span>
              </Link>
              <Link href="/admin/fx" className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent">
                <LineChart className="h-4 w-4" /> <span>FX</span>
              </Link>
            </nav>
            <div className="mt-auto flex flex-col gap-2 pt-4 border-t">
              <Button id="bp-theme-toggle" className="w-full" variant="secondary">Toggle Theme</Button>
              <form action="/auth/signout" method="post">
                <Button type="submit" className="w-full" variant="destructive">Sign Out</Button>
              </form>
            </div>
          </div>
        </aside>
        <main className="p-4 md:p-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
