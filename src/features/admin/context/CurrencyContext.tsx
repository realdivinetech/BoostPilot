'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

type CurrencyContextType = {
  currency: string;
  setCurrency: (currency: string) => void;
  isReady: boolean;
};

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState('NGN');
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('admin_display_currency');
    if (saved) {
      setCurrencyState(saved);
    }
    setIsReady(true);
  }, []);

  const setCurrency = (curr: string) => {
    setCurrencyState(curr);
    localStorage.setItem('admin_display_currency', curr);
  };

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, isReady }}>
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
