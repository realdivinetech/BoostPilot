export interface IconSource {
  icon?: string;
  name?: string;
  category?: string;
  categories?: { 
    icon?: string; 
    name?: string;
    platforms?: { icon?: string; name?: string };
  };
  platforms?: { icon?: string; name?: string };
}

export const getServiceIcon = (service: IconSource) => {
  if (!service) return '✨';
  
  // 1. Direct service icon
  if (service.icon) return service.icon;
  
  // 2. Category icon
  if (service.categories?.icon) return service.categories.icon;
  
  // 3. Platform icon (direct or via category)
  if (service.platforms?.icon) return service.platforms.icon;
  if (service.categories?.platforms?.icon) return service.categories.platforms.icon;
  
  // 4. Fallback based on name (platform name, then category, then service)
  const platformName = service.platforms?.name || service.categories?.platforms?.name || '';
  const categoryName = service.categories?.name || service.category || '';
  const serviceName = service.name || '';
  
  const name = (platformName || categoryName || serviceName || '').toLowerCase();
  if (name.includes('instagram')) return '📸';
  if (name.includes('tiktok')) return '🎵';
  if (name.includes('youtube')) return '🎥';
  if (name.includes('telegram')) return '✈️';
  if (name.includes('twitter') || name.includes(' x') || name === 'x') return '🐦';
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
  if (n.includes('twitter') || n.includes(' x') || n === 'x') return '🐦';
  if (n.includes('youtube')) return '📺';
  if (n.includes('tiktok')) return '🎵';
  if (n.includes('facebook')) return '👥';
  if (n.includes('spotify')) return '🎧';
  if (n.includes('discord')) return '🎮';
  if (n.includes('linkedin')) return '💼';
  return '🌟';
};
