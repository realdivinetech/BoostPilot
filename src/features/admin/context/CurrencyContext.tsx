'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

type CurrencyContextType = {
  currency: string;
  setCurrency: (currency: string) => void;
  isReady: boolean;
  fxRates: any[];
  setFxRates: (rates: any[]) => void;
  formatPrice: (amount: number, fromCurrency?: string) => string;
};

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export function CurrencyProvider({ children, initialFxRates = [] }: { children: React.ReactNode, initialFxRates?: any[] }) {
  const [currency, setCurrencyState] = useState('USD');
  const [fxRates, setFxRates] = useState<any[]>(initialFxRates);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('admin_display_currency');
    if (saved) {
      setCurrencyState(saved);
    }
    if (initialFxRates && initialFxRates.length > 0) {
      setFxRates(initialFxRates);
    }
    setIsReady(true);
  }, [initialFxRates]);

  const setCurrency = (curr: string) => {
    setCurrencyState(curr);
    localStorage.setItem('admin_display_currency', curr);
  };

  const formatPrice = (amount: number, fromCurrency: string = 'USD') => {
    if (!amount) return `${currency} 0.00`;
    
    // 1. Convert to USD first if not already USD
    let amountInUsd = amount;
    if (fromCurrency !== 'USD') {
      const fromRate = fxRates.find(r => r.target_currency === fromCurrency);
      if (fromRate) {
        amountInUsd = amount / fromRate.rate;
      }
    }

    // 2. Convert from USD to target currency
    let finalAmount = amountInUsd;
    if (currency !== 'USD') {
      const targetRate = fxRates.find(r => r.target_currency === currency);
      if (targetRate) {
        // Apply spread when converting from USD to target currency
        const spreadMultiplier = 1 + (Number(targetRate.spread_pct || 0) / 100);
        finalAmount = amountInUsd * targetRate.rate * spreadMultiplier;
      } else if (currency === 'NGN') {
        // Fallback for NGN if not in rates
        const ngnRate = fxRates.find(r => r.target_currency === 'NGN');
        if (ngnRate) {
          const spreadMultiplier = 1 + (Number(ngnRate.spread_pct || 0) / 100);
          finalAmount = amountInUsd * ngnRate.rate * spreadMultiplier;
        }
      }
    }

    const precision = Math.abs(finalAmount) < 0.01 ? 6 : (Math.abs(finalAmount) < 1 ? 4 : 2);
    return `${currency} ${finalAmount.toLocaleString(undefined, { 
      minimumFractionDigits: precision, 
      maximumFractionDigits: precision 
    })}`;
  };

  return (
    <CurrencyContext.Provider value={{ 
      currency, 
      setCurrency, 
      isReady, 
      fxRates, 
      setFxRates,
      formatPrice 
    }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (context === undefined) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
}
