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
    <div className={cn("space-y-3 pb-6", className)}>
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-lg md:text-xl font-black uppercase tracking-tight">{title}</h1>
          {subtitle && (
            <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest text-blue-500/80">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex items-center gap-2">
            {actions}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
