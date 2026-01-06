import { Service } from '../types';

export const getEffectiveMarkup = (service: Service) => {
  if (!service) return 0;
  if (service.markup_pct > 0) return service.markup_pct;
  if (service.categories?.markup_pct && service.categories.markup_pct > 0) return service.categories.markup_pct;
  if (service.platforms?.markup_pct && service.platforms.markup_pct > 0) return service.platforms.markup_pct;
  if (service.providers?.markup_pct && service.providers.markup_pct > 0) return service.providers.markup_pct;
  return 0;
};

export const getServiceIcon = (service: Service) => {
  if (!service) return '✨';
  if (service.icon) return service.icon;
  if (service.categories?.icon) return service.categories.icon;
  if (service.platforms?.icon) return service.platforms.icon;
  
  const name = (service.platforms?.name || service.category || '').toLowerCase();
  if (name.includes('instagram')) return '📸';
  if (name.includes('tiktok')) return '🎵';
  if (name.includes('youtube')) return '🎥';
  if (name.includes('telegram')) return '✈️';
  if (name.includes('twitter') || name.includes(' x')) return '🐦';
  if (name.includes('facebook')) return '📘';
  if (name.includes('snapchat')) return '👻';
  if (name.includes('linkedin')) return '💼';
  if (name.includes('discord')) return '🎮';
  if (name.includes('spotify')) return '🎼';
  
  return '✨';
};

export const getPlatformIcon = (name: string) => {
  const n = name.toLowerCase();
  if (n.includes('instagram')) return '📸';
  if (n.includes('telegram')) return '✈️';
  if (n.includes('twitter') || n.includes(' x ')) return '🐦';
  if (n.includes('youtube')) return '📺';
  if (n.includes('tiktok')) return '🎵';
  if (n.includes('facebook')) return '👥';
  if (n.includes('spotify')) return '🎧';
  if (n.includes('discord')) return '🎮';
  if (n.includes('linkedin')) return '💼';
  return '🌟';
};

export const formatPrice = (amount: number, currency: string, isBalance: boolean = false) => {
  if (isBalance) {
    return `${currency} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  
  // For service prices, show up to 8 decimal places but remove trailing zeros
  const formattedAmount = amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 8,
  }).replace(/\.?0+$/, '');
  
  // Ensure at least 2 decimal places if it's not a very small number
  const finalAmount = amount < 0.01 ? formattedAmount : amount.toFixed(2);
  
  return `${currency} ${finalAmount}`;
};
