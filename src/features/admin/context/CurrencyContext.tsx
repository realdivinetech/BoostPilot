'use client';

import React, { createContext, useContext, useState, useSyncExternalStore } from 'react';

type CurrencyContextType = {
  currency: string;
  setCurrency: (currency: string) => void;
  isReady: boolean;
  fxRates: any[];
  setFxRates: (rates: any[]) => void;
  formatPrice: (amount: number, fromCurrency?: string) => string;
};

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const DISPLAY_CURRENCY_KEY = 'admin_display_currency';
const currencyListeners = new Set<() => void>();

function readDisplayCurrency(): string {
  if (typeof window === 'undefined') return 'USD';
  return window.localStorage.getItem(DISPLAY_CURRENCY_KEY) || 'USD';
}

function subscribeDisplayCurrency(onStoreChange: () => void): () => void {
  currencyListeners.add(onStoreChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === DISPLAY_CURRENCY_KEY || event.key === null) onStoreChange();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    currencyListeners.delete(onStoreChange);
    window.removeEventListener('storage', onStorage);
  };
}

const subscribeNothing = () => () => {};
const clientMounted = () => true;
const serverMounted = () => false;
const serverCurrency = () => 'USD';

export function CurrencyProvider({ children, initialFxRates = [] }: { children: React.ReactNode, initialFxRates?: any[] }) {
  // localStorage cannot be read during SSR, so both values come from a store
  // that reports the server answer during hydration and the live answer after.
  const currency = useSyncExternalStore(subscribeDisplayCurrency, readDisplayCurrency, serverCurrency);
  const isReady = useSyncExternalStore(subscribeNothing, clientMounted, serverMounted);

  const [fxRates, setFxRates] = useState<any[]>(initialFxRates);
  const [prevInitialFxRates, setPrevInitialFxRates] = useState(initialFxRates);
  if (initialFxRates.length > 0 && prevInitialFxRates !== initialFxRates) {
    setPrevInitialFxRates(initialFxRates);
    setFxRates(initialFxRates);
  }

  const setCurrency = (curr: string) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(DISPLAY_CURRENCY_KEY, curr);
    }
    currencyListeners.forEach((listener) => listener());
  };

  const formatPrice = (amount: number, fromCurrency: string = 'USD') => {
    if (!amount) return `${currency} 0.00`;

    // 1. Convert to USD first if not already USD. The forward leg below applies
    //    spread (rate * (1 + spread)), so the unwind must divide by the same
    //    effective rate or the two directions stop matching.
    let amountInUsd = amount;
    if (fromCurrency !== 'USD') {
      const fromRate = fxRates.find(r => r.target_currency === fromCurrency);
      if (fromRate) {
        const spreadMultiplier = 1 + (Number(fromRate.spread_pct || 0) / 100);
        amountInUsd = amount / (fromRate.rate * spreadMultiplier);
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
