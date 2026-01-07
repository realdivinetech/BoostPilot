'use client';

import { useCurrency } from '../context/CurrencyContext';

interface PriceProps {
  amount: number;
  fromCurrency?: string;
  className?: string;
}

export function Price({ amount, fromCurrency = 'USD', className }: PriceProps) {
  const { formatPrice, isReady } = useCurrency();

  if (!isReady) {
    return <span className={className}>...</span>;
  }

  return <span className={className}>{formatPrice(amount, fromCurrency)}</span>;
}
