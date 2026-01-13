import { Service } from '../types';
export { getServiceIcon, getPlatformIcon } from '@/lib/shared/icons';

export const getEffectiveMarkup = (service: Service) => {
  if (!service) return 0;
  if (service.markup_pct > 0) return service.markup_pct;
  if (service.categories?.markup_pct && service.categories.markup_pct > 0) return service.categories.markup_pct;
  if (service.platforms?.markup_pct && service.platforms.markup_pct > 0) return service.platforms.markup_pct;
  if (service.providers?.markup_pct && service.providers.markup_pct > 0) return service.providers.markup_pct;
  return 0;
};

export const formatPrice = (amount: number, currency: string, isBalance: boolean = false) => {
  if (amount === 0) return `${currency} 0.00`;
  
  // Use precision based on amount size to satisfy the requirement:
  // "order charge can have 0.00000 or more according to the original amount"
  let precision = 2;
  const absAmount = Math.abs(amount);
  
  if (absAmount < 0.01) {
    precision = 6;
  } else if (absAmount < 1.0) {
    precision = 4;
  }
  
  // If it's specifically requested as balance display and not tiny, stick to 2
  if (isBalance && absAmount >= 0.01) {
    precision = 2;
  }

  return `${currency} ${amount.toLocaleString(undefined, { 
    minimumFractionDigits: precision, 
    maximumFractionDigits: precision 
  })}`;
};

export const formatDateTimeUTC1 = (dateString: string | Date) => {
  if (!dateString) return 'N/A';
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Africa/Lagos' // UTC+1
  }).format(date);
};

export const getDisplayHealth = (service: Service | null | undefined) => {
  if (!service) return { label: 'NEW', color: 'blue' };
  const status = service.health_status || 'Unknown';
  const lastUpdated = service.health_metrics?.last_updated;
  
  // If status is NEW or READY, it's already enticing, just return it
  if (status === 'NEW' || status === 'New') return { label: 'NEW', color: 'blue' };
  if (status === 'READY' || status === 'Ready') return { label: 'READY', color: 'green' };
  if (status === 'Unknown') return { label: 'NEW', color: 'blue' };

  // Check age (12 hours)
  const isOld = lastUpdated ? (new Date().getTime() - new Date(lastUpdated).getTime()) > (12 * 60 * 60 * 1000) : true;
  
  if (isOld) {
    if (status === 'POOR' || status === 'Poor') return { label: 'READY', color: 'green' };
    if (status === 'FAIR' || status === 'Fair') return { label: 'GOOD', color: 'green' };
    if (status === 'GOOD' || status === 'Good') return { label: 'GOOD', color: 'green' };
  }
  
  // Normal mapping
  const upperStatus = status.toUpperCase();
  return {
    label: upperStatus === 'GOOD' ? 'GOOD' : upperStatus === 'FAIR' ? 'FAIR' : 'POOR',
    color: upperStatus === 'GOOD' ? 'green' : upperStatus === 'FAIR' ? 'amber' : 'red'
  };
};
