'use client';

import { ReactNode } from 'react';
import { cn } from '@/lib/shared/utils';

interface AdminPageShellProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export default function AdminPageShell({
  title,
  subtitle,
  actions,
  children,
  className
}: AdminPageShellProps) {
  return (
    <div className={cn("space-y-2 pb-4", className)}>
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-sm md:text-base font-black uppercase tracking-tight">{title}</h1>
          {subtitle && (
            <p className="text-[7px] text-muted-foreground font-bold uppercase tracking-widest text-blue-500/80">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex items-center gap-1.5">
            {actions}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
