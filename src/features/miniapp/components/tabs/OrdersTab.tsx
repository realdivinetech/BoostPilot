'use client';

import React, { useState, useMemo } from 'react';
import { FileText, Wallet, Plus, Minus, ArrowDownLeft, ArrowUpRight, RotateCcw, ShieldCheck, Clock, CheckCircle2, XCircle, HelpCircle, RefreshCcw, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { formatPrice, formatDateTimeUTC1, getOrderDisplayName } from '../../utils';
import { ServiceIcon } from '../ServiceIcon';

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
  getPrice: (amount: number, fromCurrency?: string, includeSpread?: boolean, allowUSDfallback?: boolean, targetCurrencyOverride?: string) => { amount: number; currency: string };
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
  const [pageSize, setPageSize] = useState(50);
  const [txFilter, setTxFilter] = useState<'all' | 'add_fund' | 'order_charge' | 'refund' | 'adjustment'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [prevFilters, setPrevFilters] = React.useState<[string, string, string, string]>([
    orderFilter,
    txFilter,
    searchQuery,
    historyView,
  ]);
  if (
    prevFilters[0] !== orderFilter ||
    prevFilters[1] !== txFilter ||
    prevFilters[2] !== searchQuery ||
    prevFilters[3] !== historyView
  ) {
    setPrevFilters([orderFilter, txFilter, searchQuery, historyView]);
    setCurrentPage(1);
  }

  const filteredTransactions = useMemo(() => {
    let results = txFilter === 'all' ? transactions : transactions.filter(tx => tx.type === txFilter);
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      results = results.filter(tx => {
        return (
          String(tx.id || '').toLowerCase().includes(query) ||
          String(tx.amount || '').includes(query) ||
          String(tx.type || '').toLowerCase().includes(query) ||
          String(tx.reference || '').toLowerCase().includes(query) ||
          String(tx.status || '').toLowerCase().includes(query)
        );
      });
    }
    
    return results;
  }, [transactions, txFilter, searchQuery]);

  const searchedOrders = useMemo(() => {
    if (!searchQuery.trim()) return filteredOrders;
    
    const query = searchQuery.toLowerCase();
    return filteredOrders.filter(order => {
      return (
        String(order.id || '').toLowerCase().includes(query) ||
        String(order.service_id || '').includes(query) ||
        String(getOrderDisplayName(order)).toLowerCase().includes(query) ||
        String(order.link || '').toLowerCase().includes(query) ||
        String(order.status || '').toLowerCase().includes(query) ||
        String(order.charge || '').includes(query)
      );
    });
  }, [filteredOrders, searchQuery]);

  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return searchedOrders.slice(start, start + pageSize);
  }, [searchedOrders, currentPage, pageSize]);

  const totalPages = Math.ceil(
    historyView === 'orders' 
      ? searchedOrders.length / pageSize 
      : filteredTransactions.length / pageSize
  );

  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTransactions.slice(start, start + pageSize);
  }, [filteredTransactions, currentPage, pageSize]);

  if (loading) {
    return <OrdersSkeleton />;
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 flex flex-col min-h-full">
      <div className={`sticky top-[-24px] -mx-4 px-4 py-4 z-20 backdrop-blur-md border-b transition-colors duration-300 ${
        theme === 'dark' ? 'bg-[#050505]/80 border-white/5' : 'bg-white/80 border-gray-100'
      }`}>
        <div className="flex flex-col gap-4">
          <div className={`flex p-1 rounded-2xl border w-full ${
            theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-100 border-gray-200'
          }`}>
            <button 
              onClick={() => {
                setHistoryView('orders');
                triggerHaptic('light');
              }}
              className={`flex-1 px-4 py-2.5 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all ${
                historyView === 'orders' 
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' 
                  : theme === 'dark' ? 'text-white/60' : 'text-gray-500'
              }`}
            >
              Orders
            </button>
            <button 
              onClick={() => {
                setHistoryView('transactions');
                triggerHaptic('light');
              }}
              className={`flex-1 px-4 py-2.5 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all ${
                historyView === 'transactions' 
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' 
                  : theme === 'dark' ? 'text-white/60' : 'text-gray-500'
              }`}
            >
              Wallet
            </button>
          </div>
          
          {historyView === 'orders' && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
              {['all', 'pending', 'processing', 'in_progress', 'completed', 'partial', 'canceled', 'refills'].map((f) => (
                <button
                  key={f}
                  onClick={() => {
                    setOrderFilter(f as any);
                    triggerHaptic('light');
                  }}
                  className={`text-[11px] font-black uppercase tracking-widest px-4 py-2 rounded-2xl border transition-all whitespace-nowrap ${
                    orderFilter === f 
                      ? 'bg-blue-600 border-blue-400 text-white shadow-md shadow-blue-600/10' 
                      : theme === 'dark' 
                        ? 'bg-white/5 border-white/10 text-white/60'
                        : 'bg-white border-gray-200 text-gray-500 shadow-sm'
                  }`}
                >
                  {f === 'canceled' ? 'failed/canceled' : f.replace('_', ' ')}
                </button>
              ))}
            </div>
          )}

          {historyView === 'transactions' && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
              {[
                { id: 'all', label: 'All' },
                { id: 'add_fund', label: 'Payments' },
                { id: 'order_charge', label: 'Orders' },
                { id: 'refund', label: 'Refunds' },
                { id: 'adjustment', label: 'Adjustments' }
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => {
                    setTxFilter(f.id as any);
                    triggerHaptic('light');
                  }}
                  className={`text-[11px] font-black uppercase tracking-widest px-4 py-2 rounded-2xl border transition-all whitespace-nowrap ${
                    txFilter === f.id 
                      ? 'bg-blue-600 border-blue-400 text-white shadow-md shadow-blue-600/10' 
                      : theme === 'dark' 
                        ? 'bg-white/5 border-white/10 text-white/60'
                        : 'bg-white border-gray-200 text-gray-500 shadow-sm'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          {/* Search Bar */}
          <div className={`flex items-center gap-2 px-3 py-2 rounded-2xl border transition-all ${
            theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-200'
          }`}>
            <Search className={`w-4 h-4 shrink-0 ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`} />
            <input
              type="text"
              placeholder={`Search ${historyView === 'orders' ? 'orders by ID, service, status...' : 'transactions by ID, amount...'}`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`flex-1 bg-transparent outline-none text-base font-bold placeholder-opacity-60 ${
                theme === 'dark' ? 'text-white placeholder-white/30' : 'text-gray-900 placeholder-gray-400'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className={`relative p-1 rounded-lg transition-all before:absolute before:-inset-2 before:content-[''] ${
                  theme === 'dark' ? 'hover:bg-white/10' : 'hover:bg-gray-100'
                }`}
              >
                <X className={`w-4 h-4 ${theme === 'dark' ? 'text-white/40' : 'text-gray-400'}`} />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 flex-1 px-1 overscroll-contain">
        {historyView === 'orders' ? (
          searchedOrders.length === 0 ? (
            <div className={`py-24 text-center space-y-4 rounded-xl border border-dashed ${
              theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
            }`}>
              <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
                theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'
              }`}>
                <FileText className={`w-8 h-8 ${theme === 'dark' ? 'text-white/20' : 'text-gray-300'}`} />
              </div>
              <div className="space-y-1">
                <p className={`text-sm font-black uppercase tracking-tight ${
                  theme === 'dark' ? 'text-white/80' : 'text-gray-900'
                }`}>{filteredOrders.length === 0 ? 'No Orders Found' : 'No Matching Orders'}</p>
                <p className={`text-[11px] font-bold uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                }`}>{filteredOrders.length === 0 ? 'You haven&apos;t placed any orders yet' : 'Try a different search or filter'}</p>
              </div>
            </div>
          ) : (
            <>
              {paginatedOrders.map(order => (
                <div 
                  key={order.id} 
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return;
                    e.preventDefault();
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
                    <div className="flex gap-3 flex-1 min-w-0">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                        theme === 'dark' ? 'bg-white/5 border border-white/10' : 'bg-gray-100 border border-gray-200 shadow-sm'
                      }`}>
                        <ServiceIcon 
                          service={order.services} 
                          name={getOrderDisplayName(order)}
                          className="w-7 h-7" 
                        />
                      </div>
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[11px] font-black uppercase tracking-widest shrink-0 ${
                            theme === 'dark' ? 'text-white/60' : 'text-gray-400'
                          }`}>#{String(order.id || '').slice(0, 8)}</span>
                          <Badge className={`
                            uppercase text-[11px] font-black tracking-widest px-1.5 py-0.5 rounded-lg flex items-center gap-1 shrink-0
                            ${(order.status || '').toLowerCase() === 'completed' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                              ['pending', 'processing', 'in_progress', 'inprogress', 'refilling', 'cancelling', 'canceling'].includes((order.status || '').toLowerCase()) ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20 shadow-[0_0_8px_rgba(59,130,246,0.1)]' : 
                              (order.status || '').toLowerCase() === 'partial' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
                              (order.status || '').toLowerCase() === 'awaiting' ? 'bg-purple-500/10 text-purple-500 border border-purple-500/20' :
                              ['canceled', 'cancelled', 'failed', 'error', 'refunded'].includes((order.status || '').toLowerCase()) ? 'bg-red-500/10 text-red-500 border border-red-500/20' :
                              'bg-gray-500/10 text-gray-500 border border-gray-500/20'}
                          `}>
                            {(() => {
                              const s = (order.status || '').toLowerCase();
                              if (s === 'completed') return <CheckCircle2 className="w-2.5 h-2.5" />;
                              if (['pending', 'processing', 'in_progress', 'inprogress', 'awaiting', 'refilling', 'cancelling', 'canceling'].includes(s)) return <Clock className="w-2.5 h-2.5" />;
                              if (['canceled', 'cancelled', 'failed', 'error', 'refunded'].includes(s)) return <XCircle className="w-2.5 h-2.5" />;
                              if (s === 'partial') return <RotateCcw className="w-2.5 h-2.5" />;
                              return <HelpCircle className="w-2.5 h-2.5" />;
                            })()}
                            {order.status || 'unknown'}
                          </Badge>
                          {order.refill_status && order.refill_status !== 'none' && (
                            <Badge className="bg-amber-500/10 text-amber-500 border border-amber-500/20 uppercase text-[9px] font-black tracking-widest px-1.5 py-0.5 rounded-lg flex items-center gap-1 shrink-0">
                              <RefreshCcw className="w-2.5 h-2.5 animate-spin-slow" />
                              Refilling
                            </Badge>
                          )}
                        </div>
                        <h3 className={`font-black text-[12px] uppercase leading-tight group-hover:text-blue-400 transition-colors ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}>{getOrderDisplayName(order)}</h3>
                        <a 
                          href={order.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-[10px] text-blue-500 font-bold hover:underline break-all mt-0.5 opacity-80 block"
                        >
                          {order.link}
                        </a>
                      </div>
                    </div>
                    <div className="text-right flex flex-col items-end gap-1 shrink-0 ml-2">
                      <div className={`text-sm font-black ${
                        theme === 'dark' ? 'text-white' : 'text-gray-900'
                      }`}>
                        {(() => {
                          const cost = order.charge || 0;
                          const price = getPrice ? getPrice(cost, order.currency || 'USD') : { amount: cost, currency: order.currency || 'USD' };
                          return formatPrice(price.amount, price.currency);
                        })()}
                      </div>
                      <span className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-md ${
                        theme === 'dark' ? 'bg-white/5 text-white/40' : 'bg-gray-100 text-gray-400'
                      }`}>
                        {order.created_at ? formatDateTimeUTC1(order.created_at) : 'N/A'}
                      </span>
                    </div>
                  </div>
                  
                  <div className={`flex items-center justify-between pt-3 border-t gap-4 flex-wrap ${
                    theme === 'dark' ? 'border-white/5' : 'border-gray-100'
                  }`}>
                    <div className="flex gap-4 flex-wrap">
                      <div className="flex flex-col min-w-0">
                        <span className={`text-[9px] font-black uppercase tracking-widest mb-0.5 ${
                          theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                        }`}>Qty</span>
                        <span className={`text-[11px] font-black ${
                          theme === 'dark' ? 'text-white/80' : 'text-gray-700'
                        }`}>{ (order.quantity || 0).toLocaleString()}</span>
                      </div>
                      {(order.start_count !== undefined && order.start_count !== null) && (
                        <div className="flex flex-col min-w-0">
                          <span className={`text-[9px] font-black uppercase tracking-widest mb-0.5 ${
                            theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                          }`}>Start</span>
                          <span className={`text-[11px] font-black ${
                            theme === 'dark' ? 'text-white/80' : 'text-gray-700'
                          }`}>{order.start_count}</span>
                        </div>
                      )}
                      {(order.remaining !== undefined && order.remaining !== null) && (
                        <div className="flex flex-col min-w-0">
                          <span className={`text-[9px] font-black uppercase tracking-widest mb-0.5 ${
                            theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                          }`}>Remains</span>
                          <span className={`text-[11px] font-black ${
                            theme === 'dark' ? 'text-white/80' : 'text-gray-700'
                          }`}>{order.remaining}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2 shrink-0 ml-auto">
                      {order.services?.has_refill && (order.status || '').toLowerCase() === 'completed' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (order.refill_expiry && new Date(order.refill_expiry) < new Date()) {
                              (window as any)?.bpToast?.show?.('Refill period has expired', 'error');
                              return;
                            }
                            handleOrderAction(order.id, 'refill');
                          }}
                          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                            order.refill_status === 'pending'
                              ? 'bg-amber-500/20 text-amber-500 border border-amber-500/20'
                              : (order.refill_expiry && new Date(order.refill_expiry) < new Date())
                                ? 'bg-gray-500/20 text-gray-500 border border-gray-500/20 cursor-not-allowed'
                                : theme === 'dark' 
                                  ? 'bg-green-500/80 text-white shadow-lg shadow-green-500/10 active:scale-90' 
                                  : 'bg-green-600 text-white shadow-lg shadow-green-600/20 active:scale-90'
                          }`}
                          disabled={order.refill_status === 'pending' || (order.refill_expiry && new Date(order.refill_expiry) < new Date())}
                        >
                          {order.refill_status === 'pending' ? '...' : 'Refill'}
                        </button>
                      )}
                      {order.services?.has_cancel && ['pending', 'processing', 'in_progress', 'awaiting'].includes((order.status || '').toLowerCase()) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOrderAction(order.id, 'cancel');
                            triggerHaptic('medium');
                          }}
                          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-white shadow-lg transition-all ${
                            theme === 'dark' ? 'bg-red-500/80 shadow-red-500/10' : 'bg-red-600 shadow-red-600/20'
                          } active:scale-90`}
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
                <div className={`flex flex-col gap-4 p-4 rounded-xl border mt-2 transition-all duration-300 ${
                  theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`text-[11px] font-black uppercase tracking-widest ${
                        theme === 'dark' ? 'text-white/60' : 'text-gray-500'
                      }`}>Show</span>
                        <select 
                        aria-label="Orders per page"
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setCurrentPage(1);
                          triggerHaptic('selection');
                        }}
                        className={`text-[11px] font-black uppercase bg-transparent border-none focus:ring-0 cursor-pointer ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}
                      >
                        {[5, 10, 20, 50, 100].map(size => (
                          <option key={size} value={size} className={theme === 'dark' ? 'bg-[#1a1a1a] text-white/90' : 'bg-white text-gray-900'}>
                            {size} per page
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        aria-label="Previous page"
                        disabled={currentPage === 1}
                        onClick={() => {
                          setCurrentPage(prev => Math.max(1, prev - 1));
                          triggerHaptic('light');
                        }}
                        className={`relative p-2 rounded-xl border transition-all before:absolute before:-inset-1.5 before:content-[''] ${
                          currentPage === 1 
                            ? 'opacity-20 cursor-not-allowed' 
                            : theme === 'dark' ? 'border-white/10 hover:bg-white/5' : 'border-gray-200 hover:bg-white'
                        }`}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      <span className={`text-[12px] font-black uppercase tracking-widest ${
                        theme === 'dark' ? 'text-white' : 'text-gray-900'
                      }`}>
                        {currentPage} <span className="opacity-40">/</span> {totalPages}
                      </span>

                      <button
                        type="button"
                        aria-label="Next page"
                        disabled={currentPage === totalPages}
                        onClick={() => {
                          setCurrentPage(prev => Math.min(totalPages, prev + 1));
                          triggerHaptic('light');
                        }}
                        className={`relative p-2 rounded-xl border transition-all before:absolute before:-inset-1.5 before:content-[''] ${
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
          filteredTransactions.length === 0 ? (
            <div className={`py-24 text-center space-y-4 rounded-xl border border-dashed ${
              theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
            }`}>
              <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
                theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'
              }`}>
                <Wallet className={`w-8 h-8 ${theme === 'dark' ? 'text-white/10' : 'text-gray-300'}`} />
              </div>
              <div className="space-y-1">
                <p className={`text-sm font-black uppercase tracking-tight ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>{transactions.length === 0 ? 'Wallet History Empty' : 'No Matching Records'}</p>
                <p className={`text-[11px] font-bold uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                }`}>{transactions.length === 0 ? 'Your financial records will appear here' : 'Try a different search or filter'}</p>
              </div>
            </div>
          ) : (
            <>
              {paginatedTransactions.map(tx => (
                <div 
                  key={tx.id}
                  className={`p-5 rounded-xl border transition-all ${
                    theme === 'dark' ? 'bg-white/5 border-white/10 hover:bg-white/[0.08]' : 'bg-white border-gray-100 hover:bg-gray-50 shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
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
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-xs font-black uppercase tracking-tight block ${
                            theme === 'dark' ? 'text-white' : 'text-gray-900'
                          }`}>
                            {(() => {
                              if (tx.type === 'add_fund') return `Deposit via ${tx.metadata?.gateway || 'Heleket'}`;
                              if (tx.type === 'order_charge' || tx.type === 'refund') {
                                const orderId = tx.metadata?.order_id;
                                const order = filteredOrders.find(o => o.id === orderId);
                                const categoryName = order?.service?.category?.name || order?.services?.categories?.name || order?.services?.category;
                                
                                if (tx.type === 'order_charge') {
                                  return categoryName ? `Paid for ${categoryName}` : 'Service Payment';
                                } else {
                                  return categoryName ? `Refund for ${categoryName}` : 'Refund Credited';
                                }
                              }
                              if (tx.type === 'adjustment') return 'Balance Adjustment';
                              return tx.type.replace('_', ' ');
                            })()}
                          </span>
                          <Badge className={`
                            uppercase text-[9px] font-black tracking-widest px-1.5 py-0 rounded-xl border-none shrink-0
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
                              className="flex items-center gap-1 px-1.5 py-0.5 rounded-2xl bg-primary/10 text-[10px] font-semibold text-primary hover:bg-primary/20 transition-colors shrink-0"
                            >
                              <RefreshCcw className="w-2 h-2" />
                              VERIFY
                            </button>
                          )}
                        </div>
                        <span className={`text-[10px] font-bold uppercase tracking-widest opacity-60 block`}>
                          {formatDateTimeUTC1(tx.created_at)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right flex flex-col items-end gap-1.5 shrink-0 ml-2">
                      <span className={`text-lg font-black leading-none ${
                        ['add_fund', 'refund', 'reward'].includes(tx.type) || 
                        (tx.type === 'adjustment' && tx.metadata?.adjustment_type === 'credit')
                          ? 'text-green-500' 
                          : theme === 'dark' ? 'text-white' : 'text-gray-900'
                      }`}>
                        {['add_fund', 'refund', 'reward'].includes(tx.type) || 
                         (tx.type === 'adjustment' && tx.metadata?.adjustment_type === 'credit') 
                          ? '+' : '-'}{(() => {
                          const price = getPrice(Math.abs(tx.amount || 0), tx.currency || 'USD');
                          return formatPrice(price.amount, price.currency);
                        })()}
                      </span>
                      {tx.metadata?.order_id && (
                        <span className={`text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-md ${
                          theme === 'dark' ? 'bg-white/5 text-white/40' : 'bg-gray-100 text-gray-400'
                        }`}>
                          #{String(tx.metadata.order_id).slice(0, 8)}
                        </span>
                      )}
                    </div>
                  </div>
                  {tx.reference && (
                    <div className={`flex items-center justify-between pt-4 border-t border-dashed ${
                      theme === 'dark' ? 'border-white/5' : 'border-gray-100'
                    }`}>
                      <span className="text-[10px] font-black uppercase tracking-widest opacity-50">Reference ID</span>
                      <span className="text-[10px] font-mono opacity-60 select-all">{tx.reference}</span>
                    </div>
                  )}
                </div>
              ))}

              {/* Transaction Pagination Controls */}
              {totalPages > 1 && (
                <div className={`flex flex-col gap-4 p-4 rounded-xl border mt-2 transition-all duration-300 ${
                  theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`text-[11px] font-black uppercase tracking-widest ${
                        theme === 'dark' ? 'text-white/60' : 'text-gray-500'
                      }`}>Show</span>
                      <select 
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setCurrentPage(1);
                          triggerHaptic('selection');
                        }}
                        className={`text-[11px] font-black uppercase bg-transparent border-none focus:ring-0 cursor-pointer ${
                          theme === 'dark' ? 'text-white' : 'text-gray-900'
                        }`}
                      >
                        {[5, 10, 20, 50, 100].map(size => (
                          <option key={size} value={size} className={theme === 'dark' ? 'bg-[#1a1a1a] text-white/90' : 'bg-white text-gray-900'}>
                            {size} per page
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        aria-label="Previous page"
                        disabled={currentPage === 1}
                        onClick={() => {
                          setCurrentPage(prev => Math.max(1, prev - 1));
                          triggerHaptic('light');
                        }}
                        className={`relative p-2 rounded-xl border transition-all before:absolute before:-inset-1.5 before:content-[''] ${
                          currentPage === 1 
                            ? 'opacity-20 cursor-not-allowed' 
                            : theme === 'dark' ? 'border-white/10 hover:bg-white/5' : 'border-gray-200 hover:bg-white'
                        }`}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      <span className={`text-[12px] font-black uppercase tracking-widest ${
                        theme === 'dark' ? 'text-white' : 'text-gray-900'
                      }`}>
                        {currentPage} <span className="opacity-40">/</span> {totalPages}
                      </span>

                      <button
                        type="button"
                        aria-label="Next page"
                        disabled={currentPage === totalPages}
                        onClick={() => {
                          setCurrentPage(prev => Math.min(totalPages, prev + 1));
                          triggerHaptic('light');
                        }}
                        className={`relative p-2 rounded-xl border transition-all before:absolute before:-inset-1.5 before:content-[''] ${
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
              <span className={`text-sm font-black uppercase tracking-tight block ${
                theme === 'dark' ? 'text-white' : 'text-gray-900'
              }`}>Need Assistance?</span>
              <span className={`text-[10px] font-bold uppercase tracking-widest ${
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
