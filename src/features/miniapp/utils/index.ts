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
  
  // If provider is down, force RED status with UNAVAILABLE label
  if (service.providers?.status === 'down') {
    return { label: 'UNAVAILABLE', color: 'red' };
  }
  
  const status = (service.health_status || 'Unknown').toUpperCase();
  const lastUpdated = service.health_metrics?.last_updated;
  
  // Check if health data is stale
  const isStale = !lastUpdated || (Date.now() - new Date(lastUpdated).getTime()) > (7 * 24 * 60 * 60 * 1000); // 7 days
  
  // New services are promising
  if (status === 'NEW') return { label: 'NEW', color: 'blue' };
  
  // Stale data handling: show as stale regardless of status - data is too old to be reliable
  if (isStale) {
    return { label: 'STALE', color: 'gray' }; // Data is outdated, cannot determine current status
  }
  
  // Fresh data: show actual status
  if (status === 'GOOD' || status === 'READY') return { label: 'GOOD', color: 'green' };
  if (status === 'FAIR') return { label: 'FAIR', color: 'amber' };
  if (status === 'POOR') return { label: 'POOR', color: 'red' };
  if (status === 'UNKNOWN') return { label: 'UNKNOWN', color: 'gray' };
  
  // Default fallback
  return { label: 'UNKNOWN', color: 'gray' };
};

export const REMOVED_SERVICE_LABEL = 'Removed Service';

export const getOrderDisplayName = (order: {
  services?: { name?: string | null } | null;
  service_name?: string | null;
} | null | undefined): string => {
  if (order?.services?.name) return order.services.name;
  if (order?.service_name) return order.service_name;
  return REMOVED_SERVICE_LABEL;
};

export const isOrderReorderable = (
  order: { service_id?: number | null } | null | undefined,
  services: { id: number }[] | null | undefined
): boolean => {
  if (!order?.service_id) return false;
  if (!Array.isArray(services)) return false;
  return services.some((service) => service && service.id === order.service_id);
};
