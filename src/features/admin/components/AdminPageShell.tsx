'use client';

import { ReactNode } from 'react';
import { cn } from '@/lib/shared/utils';
import AdminStatsCards from './AdminStatsCards';

interface AdminPageShellProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  showStats?: boolean;
  stats?: {
    totalUsers: { value: string };
    totalOrders: { value: string; trend?: string };
    totalProfit: { value: string; trend?: string };
    providerBalance: { value: string };
    totalUserBalances: { value: string };
    activeTickets: { value: string };
  };
}

export default function AdminPageShell({
  title,
  subtitle,
  actions,
  children,
  className,
  showStats = false,
  stats
}: AdminPageShellProps) {
  return (
    <div className={cn("space-y-8 pb-8", className)}>
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between px-1">
        <div className="space-y-1">
          <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tighter">{title}</h1>
          {subtitle && (
            <p className="text-[12px] md:text-[14px] text-primary/60 font-black uppercase tracking-[0.2em] mt-1">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex items-center gap-3">
            {actions}
          </div>
        )}
      </div>

      {showStats && stats && <AdminStatsCards stats={stats} />}
      
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-150">
        {children}
      </div>
    </div>
  );
}
