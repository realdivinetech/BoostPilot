'use client';

import React, { useState, useMemo } from 'react';
import { FileText, Wallet, Plus, Minus, ArrowDownLeft, ArrowUpRight, RotateCcw, ShieldCheck, Clock, CheckCircle2, XCircle, HelpCircle, RefreshCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { formatPrice, formatDateTimeUTC1 } from '../../utils';

interface OrdersTabProps {
  theme: 'dark' | 'light';
  loading: boolean;
  historyView: 'orders' | 'transactions';
  setHistoryView: (view: 'orders' | 'transactions') => void;
  orderFilter: 'all' | 'pending' | 'processing' | 'in_progress' | 'completed' | 'partial' | 'canceled' | 'refills';
  setOrderFilter: (filter: 'all' | 'pending' | 'processing' | 'in_progress' | 'completed' | 'partial' | 'canceled' | 'refills') => void;
  filteredOrders: any[];
  transactions: any[];
  services: any[];
  setSelectedService: (service: any) => void;
  setOrderFormData: (data: any) => void;
  getPrice: (amount: number, currency?: string) => { amount: number; currency: string };
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
  OrdersSkeleton: React.ComponentType;
  handleTabChange: (tab: string) => void;
  handleOrderAction: (orderId: string, action: 'cancel' | 'refill') => void;
  handleCheckPaymentStatus: (transactionId: string) => void;
}

export const OrdersTab: React.FC<OrdersTabProps> = ({
  theme,
  loading,
  historyView,
  setHistoryView,
  orderFilter,
  setOrderFilter,
  filteredOrders,
  transactions,
  services,
  setSelectedService,
  setOrderFormData,
  getPrice,
  triggerHaptic,
  OrdersSkeleton,
  handleTabChange,
  handleOrderAction,
  handleCheckPaymentStatus
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Reset page when filter changes
  React.useEffect(() => {
    setCurrentPage(1);
  }, [orderFilter]);

  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredOrders.length / pageSize);

  if (loading) {
    return <OrdersSkeleton />;
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 flex flex-col min-h-full">
      <div className="flex flex-col gap-4 px-1">
        <div className={`flex p-1 rounded-2xl border w-full ${
          theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-100 border-gray-200'
        }`}>
          <button 
            onClick={() => {
              setHistoryView('orders');
              triggerHaptic('light');
            }}
            className={`flex-1 px-4 py-2.5 rounded-2xl text-[16px] font-black uppercase tracking-widest transition-all ${
              historyView === 'orders' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' 
                : theme === 'dark' ? 'text-white/40' : 'text-gray-500'
            }`}
          >
            Orders
          </button>
          <button 
            onClick={() => {
              setHistoryView('transactions');
              triggerHaptic('light');
            }}
            className={`flex-1 px-4 py-2.5 rounded-2xl text-[16px] font-black uppercase tracking-widest transition-all ${
              historyView === 'transactions' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' 
                : theme === 'dark' ? 'text-white/40' : 'text-gray-500'
            }`}
          >
            Wallet
          </button>
        </div>
        
        {historyView === 'orders' && (
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
            {['all', 'pending', 'processing', 'in_progress', 'completed', 'partial', 'canceled', 'refills'].map((f) => (
              <button
                key={f}
                onClick={() => {
                  setOrderFilter(f as any);
                  triggerHaptic('light');
                }}
                className={`text-[16px] font-black uppercase tracking-widest px-4 py-2 rounded-2xl border transition-all whitespace-nowrap ${
                  orderFilter === f 
                    ? 'bg-blue-600 border-blue-400 text-white shadow-md shadow-blue-600/10' 
                    : theme === 'dark' 
                      ? 'bg-white/5 border-white/10 text-white/40'
                      : 'bg-white border-gray-200 text-gray-500 shadow-sm'
                }`}
              >
                {f.replace('_', ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 flex-1">
        {historyView === 'orders' ? (
          filteredOrders.length === 0 ? (
            <div className={`py-24 text-center space-y-4 rounded-xl border border-dashed ${
              theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
            }`}>
              <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
                theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'
              }`}>
                <FileText className={`w-8 h-8 ${theme === 'dark' ? 'text-white/10' : 'text-gray-300'}`} />
              </div>
              <div className="space-y-1">
                <p className={`text-[18px] font-black uppercase tracking-tight ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>Empty Archives</p>
                <p className={`text-[16px] font-bold uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                }`}>No {orderFilter !== 'all' ? orderFilter : ''} orders detected</p>
              </div>
            </div>
          ) : (
            <>
              {paginatedOrders.map(order => (
                <div 
                  key={order.id} 
                  onClick={() => {
                    const svc = services.find(s => s.id === order.service_id);
                    if (svc) {
                      setSelectedService(svc);
                      handleTabChange('new-order');
                      setOrderFormData({ 
                        link: order.link, 
                        quantity: order.quantity, 
                        promo_code: '',
                        runs: 0,
                        interval: 0,
                        details: {}
                      });
                      triggerHaptic('selection');
                    }
                  }}
                  className={`group p-3.5 rounded-xl transition-all active:scale-[0.98] cursor-pointer border ${
                    theme === 'dark' 
                      ? 'bg-white/5 border-white/10 hover:bg-white/[0.08] hover:border-white/20' 
                      : 'bg-white border-gray-100 hover:bg-gray-50 hover:border-gray-200 shadow-sm'
                  }`}
                >
                  <div className="flex justify-between items-start mb-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[13px] font-black uppercase tracking-widest ${
                          theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                        }`}>#{String(order.id || '').slice(0, 8)}</span>
                        <Badge className={`
                          uppercase text-[12px] font-black tracking-widest px-1.5 py-0 rounded-lg flex items-center gap-1
                          ${(order.status || '').toLowerCase() === 'completed' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                            ['pending', 'processing', 'in_progress', 'inprogress'].includes((order.status || '').toLowerCase()) ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20' : 
                            (order.status || '').toLowerCase() === 'partial' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
                            'bg-red-500/10 text-red-500 border border-red-500/20'}
                        `}>
                          {(() => {
                            const s = (order.status || '').toLowerCase();
                            if (s === 'completed') return <CheckCircle2 className="w-2.5 h-2.5" />;
                            if (['pending', 'processing', 'in_progress', 'inprogress'].includes(s)) return <Clock className="w-2.5 h-2.5" />;
                            if (s === 'canceled' || s === 'cancelled' || s === 'error') return <XCircle className="w-2.5 h-2.5" />;
                            return <HelpCircle className="w-2.5 h-2.5" />;
                          })()}
                          {order.status || 'unknown'}
                        </Badge>
                      </div>
                      <h3 className={`font-black text-[16px] uppercase leading-tight group-hover:text-blue-400 transition-colors ${
                        theme === 'dark' ? 'text-white' : 'text-gray-900'
                      }`}>{order.services?.name || 'Unknown Service'}</h3>
                      
                      {/* Health Status Indicator */}
                      <div className="flex items-center gap-1 mt-0.5">
                        <div className={`w-1 h-1 rounded-full ${
                          (order.services?.health_status || 'Unknown').toLowerCase() === 'good' ? 'bg-green-500 shadow-[0_0_5px_rgba(34,197,94,0.5)]' :
                          (order.services?.health_status || 'Unknown').toLowerCase() === 'fair' ? 'bg-amber-500 shadow-[0_0_5px_rgba(245,158,11,0.5)]' :
                          (order.services?.health_status || 'Unknown').toLowerCase() === 'poor' ? 'bg-red-500 shadow-[0_0_5px_rgba(239,68,68,0.5)]' :
                          'bg-gray-500'
                        }`} />
                        <span className={`text-[12px] font-black uppercase tracking-widest ${
                          (order.services?.health_status || 'Unknown').toLowerCase() === 'good' ? 'text-green-500/40' :
                          (order.services?.health_status || 'Unknown').toLowerCase() === 'fair' ? 'text-amber-500/40' :
                          (order.services?.health_status || 'Unknown').toLowerCase() === 'poor' ? 'text-red-500/40' :
                          'text-gray-500/40'
                        }`}>
                          Health: {order.services?.health_status || 'Unknown'}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`text-[16px] font-black ${
                        theme === 'dark' ? 'text-white' : 'text-gray-900'
                      }`}>{(() => {
                        const price = getPrice(order.charge || 0, order.currency || 'USD');
                        return formatPrice(price.amount, price.currency);
                      })()}</span>
                      <span className={`text-[12px] font-black uppercase tracking-widest block mt-0.5 ${
                        theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                      }`}>{order.created_at ? formatDateTimeUTC1(order.created_at) : 'N/A'}</span>
                    </div>
                  </div>
                  
                  <div className={`flex items-center justify-between pt-3 border-t ${
                    theme === 'dark' ? 'border-white/5' : 'border-gray-100'
                  }`}>
                    <div className="flex gap-3">
                      <div className="flex flex-col">
                        <span className={`text-[12px] font-black uppercase tracking-widest mb-0.5 ${
                          theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                        }`}>Qty</span>
                        <span className={`text-[14px] font-black ${
                          theme === 'dark' ? 'text-white/60' : 'text-gray-700'
                        }`}>{ (order.quantity || 0).toLocaleString()}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className={`text-[12px] font-black uppercase tracking-widest mb-0.5 ${
                          theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                        }`}>Start</span>
                        <span className={`text-[14px] font-black ${
                          theme === 'dark' ? 'text-white/60' : 'text-gray-700'
                        }`}>{order.start_count ?? '—'}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className={`text-[12px] font-black uppercase tracking-widest mb-0.5 ${
                          theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                        }`}>Remains</span>
                        <span className={`text-[14px] font-black ${
                          theme === 'dark' ? 'text-white/60' : 'text-gray-700'
                        }`}>{order.remaining ?? '—'}</span>
                      </div>
                    </div>

                    <div className="flex gap-1.5">
                      {order.services?.has_refill && (order.status || '').toLowerCase() === 'completed' && (
                        <div className="flex flex-col gap-0.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (order.refill_expiry && new Date(order.refill_expiry) < new Date()) {
                                (window as any)?.bpToast?.show?.('Refill period has expired', 'error');
                                return;
                              }
                              handleOrderAction(order.id, 'refill');
                            }}
                            className={`px-3 py-1.5 rounded-xl text-[13px] font-black uppercase tracking-widest transition-all ${
                              order.refill_status === 'pending'
                                ? 'bg-amber-500/20 text-amber-500 border border-amber-500/20'
                                : (order.refill_expiry && new Date(order.refill_expiry) < new Date())
                                  ? 'bg-gray-500/20 text-gray-500 border border-gray-500/20 cursor-not-allowed'
                                  : 'bg-green-600 text-white shadow-lg shadow-green-600/20 active:scale-90'
                            }`}
                            disabled={order.refill_status === 'pending' || (order.refill_expiry && new Date(order.refill_expiry) < new Date())}
                          >
                            {order.refill_status === 'pending' ? '...' : 'Refill'}
                          </button>
                        </div>
                      )}
                      {order.services?.has_cancel && ['pending', 'processing', 'in_progress'].includes((order.status || '').toLowerCase()) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOrderAction(order.id, 'cancel');
                          }}
                          className="px-3 py-1.5 rounded-xl text-[13px] font-black uppercase tracking-widest bg-red-600 text-white shadow-lg shadow-red-600/20 active:scale-90 transition-all"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className={`flex flex-col gap-4 p-4 rounded-xl border mt-2 ${
                  theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`text-[14px] font-black uppercase tracking-widest ${
                        theme === 'dark' ? 'text-white/40' : 'text-gray-500'
                      }`}>Show</span>
                      <select 
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setCurrentPage(1);
                          triggerHaptic('selection');
                        }}
                        className={`text-[14px] font-black uppercase bg-transparent border-none focus:ring-0 ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}
                      >
                        {[5, 10, 20, 50].map(size => (
                          <option key={size} value={size} className={theme === 'dark' ? 'bg-gray-900' : 'bg-white'}>
                            {size} per page
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-4">
                      <button
                        disabled={currentPage === 1}
                        onClick={() => {
                          setCurrentPage(prev => Math.max(1, prev - 1));
                          triggerHaptic('light');
                        }}
                        className={`p-2 rounded-xl border transition-all ${
                          currentPage === 1 
                            ? 'opacity-20 cursor-not-allowed' 
                            : theme === 'dark' ? 'border-white/10 hover:bg-white/5' : 'border-gray-200 hover:bg-white'
                        }`}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      <span className={`text-[14px] font-black uppercase tracking-widest ${
                        theme === 'dark' ? 'text-white' : 'text-gray-900'
                      }`}>
                        {currentPage} <span className="opacity-40">/</span> {totalPages}
                      </span>

                      <button
                        disabled={currentPage === totalPages}
                        onClick={() => {
                          setCurrentPage(prev => Math.min(totalPages, prev + 1));
                          triggerHaptic('light');
                        }}
                        className={`p-2 rounded-xl border transition-all ${
                          currentPage === totalPages 
                            ? 'opacity-20 cursor-not-allowed' 
                            : theme === 'dark' ? 'border-white/10 hover:bg-white/5' : 'border-gray-200 hover:bg-white'
                        }`}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )
        ) : (
          transactions.length === 0 ? (
            <div className={`py-24 text-center space-y-4 rounded-xl border border-dashed ${
              theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
            }`}>
              <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
                theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'
              }`}>
                <Wallet className={`w-8 h-8 ${theme === 'dark' ? 'text-white/10' : 'text-gray-300'}`} />
              </div>
              <div className="space-y-1">
                <p className={`text-[18px] font-black uppercase tracking-tight ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>Wallet History Empty</p>
                <p className={`text-[14px] font-bold uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/20' : 'text-gray-400'
                }`}>Your financial records will appear here</p>
              </div>
            </div>
          ) : (
            transactions.map(tx => (
              <div 
                key={tx.id}
                className={`p-5 rounded-xl border transition-all ${
                  theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/[0.08]' : 'bg-white border-gray-100 hover:bg-gray-50 shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                      tx.status === 'success' ? 'bg-green-500/10 text-green-500' : 
                      tx.status === 'pending' ? 'bg-amber-500/10 text-amber-500' : 
                      tx.status === 'failed' || tx.status === 'canceled' ? 'bg-red-500/10 text-red-500' : 'bg-blue-500/10 text-blue-500'
                    }`}>
                      {(() => {
                        if (tx.type === 'add_fund') return <ArrowDownLeft className="w-6 h-6" />;
                        if (tx.type === 'refund') return <RotateCcw className="w-6 h-6" />;
                        if (tx.type === 'order_charge') return <ArrowUpRight className="w-6 h-6" />;
                        if (tx.type === 'adjustment') return <ShieldCheck className="w-6 h-6" />;
                        return tx.amount > 0 ? <Plus className="w-6 h-6" /> : <Minus className="w-6 h-6" />;
                      })()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[16px] font-black uppercase tracking-tight block ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}>
                          {(() => {
                            if (tx.type === 'add_fund') return `Deposit via ${tx.metadata?.gateway || 'Heleket'}`;
                            if (tx.type === 'order_charge' || tx.type === 'refund') {
                              const orderId = tx.metadata?.order_id;
                              const order = filteredOrders.find(o => o.id === orderId);
                              const categoryName = order?.service?.category?.name || order?.services?.categories?.name || order?.services?.category;
                              const idDisplay = orderId ? ` (#${orderId})` : '';
                              
                              if (tx.type === 'order_charge') {
                                return categoryName ? `Paid for ${categoryName}${idDisplay}` : `Service Payment${idDisplay}`;
                              } else {
                                return categoryName ? `Refund for ${categoryName}${idDisplay}` : `Refund Credited${idDisplay}`;
                              }
                            }
                            if (tx.type === 'adjustment') return 'Balance Adjustment';
                            return tx.type.replace('_', ' ');
                          })()}
                        </span>
                        <Badge className={`
                          uppercase text-[12px] font-black tracking-widest px-1.5 py-0 rounded-xl border-none
                          ${tx.status === 'success' ? 'bg-green-500/10 text-green-500' : 
                            tx.status === 'pending' ? 'bg-amber-500/10 text-amber-500' : 
                            'bg-red-500/10 text-red-500'}
                        `}>
                          {tx.status}
                        </Badge>
                        {tx.status === 'pending' && tx.type === 'add_fund' && (
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCheckPaymentStatus(tx.id);
                              triggerHaptic('light');
                            }}
                            className="flex items-center gap-1 px-1.5 py-0.5 rounded-2xl bg-primary/10 text-[11px] font-black text-primary hover:bg-primary/20 transition-colors"
                          >
                            <RefreshCcw className="w-2 h-2" />
                            VERIFY
                          </button>
                        )}
                      </div>
                      <span className={`text-[14px] font-bold uppercase tracking-widest opacity-40`}>
                        {new Date(tx.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`text-[16px] font-black block ${
                      tx.type === 'add_fund' || tx.type === 'refund' ? 'text-green-500' : 'text-red-500'
                    }`}>
                      {tx.type === 'add_fund' || tx.type === 'refund' ? '+' : '-'}{(() => {
                        const price = getPrice(Math.abs(tx.amount || 0), tx.currency || 'USD');
                        return formatPrice(price.amount, price.currency);
                      })()}
                    </span>
                    {tx.metadata?.order_id && (
                      <span className={`text-[14px] font-black uppercase tracking-widest opacity-30`}>
                        Order #{String(tx.metadata.order_id).slice(0, 8)}
                      </span>
                    )}
                  </div>
                </div>
                {tx.reference && (
                  <div className={`flex items-center justify-between pt-4 border-t border-dashed ${
                    theme === 'dark' ? 'border-white/5' : 'border-gray-100'
                  }`}>
                    <span className="text-[14px] font-black uppercase tracking-widest opacity-30">Reference ID</span>
                    <span className="text-[14px] font-mono opacity-40 select-all">{tx.reference}</span>
                  </div>
                )}
              </div>
            ))
          )
        )}
      </div>

      {/* Support Button */}
      <div className="pt-4 pb-2">
        <button
          onClick={() => {
            handleTabChange('support');
            triggerHaptic('medium');
          }}
          className={`w-full p-5 rounded-2xl flex items-center justify-between group transition-all active:scale-[0.98] border ${
            theme === 'dark' 
              ? 'bg-blue-600/10 border-blue-500/20 hover:bg-blue-600/20' 
              : 'bg-blue-50 border-blue-100 hover:bg-blue-100 shadow-sm'
          }`}
        >
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${
              theme === 'dark' ? 'bg-blue-600/20 text-blue-400' : 'bg-white text-blue-600 shadow-sm'
            }`}>
              <HelpCircle className="w-6 h-6" />
            </div>
            <div className="text-left">
              <span className={`text-[18px] font-black uppercase tracking-tight block ${
                theme === 'dark' ? 'text-white' : 'text-gray-900'
              }`}>Need Assistance?</span>
              <span className={`text-[14px] font-bold uppercase tracking-widest ${
                theme === 'dark' ? 'text-white/40' : 'text-gray-400'
              }`}>Open a support ticket 24/7</span>
            </div>
          </div>
          <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
            theme === 'dark' ? 'bg-white/5 text-white/20 group-hover:text-blue-400' : 'bg-white/50 text-gray-300 group-hover:text-blue-600'
          }`}>
            <Plus className="w-4 h-4" />
          </div>
        </button>
      </div>
    </div>
  );
};
