'use client';

import { useState, useEffect } from 'react';
import { TrendingUp, Users, ShoppingCart, AlertCircle, Coins, CreditCard, Wallet } from 'lucide-react';
import { cn } from '@/lib/shared/utils';
import { useCurrency } from '../context/CurrencyContext';

interface StatCardProps {
  label: string;
  value: string;
  trend?: string;
  icon: any;
  color: string;
}

function StatCard({ label, value, trend, icon: Icon, color }: StatCardProps) {
  return (
    <div className="bg-background/40 backdrop-blur-xl border border-border rounded-[1.5rem] p-5 flex items-center gap-5 hover:border-primary/20 transition-all group overflow-hidden relative">
      <div className={cn("h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 shadow-lg shadow-black/5 transition-transform group-hover:scale-110 duration-500", color)}>
        <Icon className="h-6 w-6 text-white" />
      </div>
      <div className="flex flex-col">
        <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground/60">{label}</span>
        <div className="flex items-baseline gap-2">
          <span className="text-xl font-black text-foreground">{value}</span>
          {trend && (
            <span className="text-[10px] font-black text-emerald-500 uppercase tracking-tighter">+{trend}</span>
          )}
        </div>
      </div>
      {/* Subtle background glow */}
      <div className={cn("absolute -right-4 -bottom-4 w-24 h-24 blur-3xl opacity-[0.03] rounded-full", color)} />
    </div>
  );
}

interface AdminStatsCardsProps {
  stats: {
    totalUsers: number;
    totalOrders: number;
    totalProfitUSD: number;
    providerBalanceUSD: number;
    totalUserBalancesUSD: number;
    activeTickets: number;
    totalGmvUSD: number;
    totalDepositsUSD: number;
  };
}

export default function AdminStatsCards({ stats }: AdminStatsCardsProps) {
  const { formatPrice } = useCurrency();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-in fade-in slide-in-from-top-4 duration-1000">
      <StatCard 
        label="Total Users" 
        value={stats.totalUsers.toLocaleString()} 
        icon={Users} 
        color="bg-blue-500"
      />
      <StatCard 
        label="Total Orders" 
        value={stats.totalOrders.toLocaleString()} 
        icon={ShoppingCart} 
        color="bg-primary"
      />
      <StatCard 
        label="GMV (Lifetime)" 
        value={formatPrice(stats.totalGmvUSD, 'USD')} 
        icon={Coins} 
        color="bg-indigo-500"
      />
      <StatCard 
        label="Total Deposits" 
        value={formatPrice(stats.totalDepositsUSD, 'USD')} 
        icon={Wallet} 
        color="bg-purple-500"
      />
      <StatCard 
        label="Total Profit" 
        value={formatPrice(stats.totalProfitUSD, 'USD')} 
        icon={TrendingUp} 
        color="bg-emerald-500"
      />
      <StatCard 
        label="Provider Balance" 
        value={formatPrice(stats.providerBalanceUSD, 'USD')} 
        icon={CreditCard} 
        color="bg-amber-500"
      />
      <StatCard 
        label="User Balances" 
        value={formatPrice(stats.totalUserBalancesUSD, 'USD')} 
        icon={Coins} 
        color="bg-emerald-600/80"
      />
      <StatCard 
        label="Active Tickets" 
        value={stats.activeTickets.toString()} 
        icon={AlertCircle} 
        color="bg-rose-500"
      />
    </div>
  );
}
