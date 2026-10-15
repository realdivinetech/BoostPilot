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

interface PlatformMatcher {
  icon: string;
  pattern: RegExp;
}

// Ordered: specific names first, ambiguous ones ("x") last so they only win
// when nothing more precise matched.
const PLATFORM_MATCHERS: PlatformMatcher[] = [
  { icon: '📸', pattern: /instagram|\big\b/i },
  { icon: '🎵', pattern: /tiktok/i },
  { icon: '🎥', pattern: /youtube|\byt\b/i },
  { icon: '✈️', pattern: /telegram|\btg\b|\btgts\b/i },
  { icon: '📘', pattern: /facebook|\bfb\b/i },
  { icon: '👻', pattern: /snapchat|\bsnap\b/i },
  { icon: '💼', pattern: /linkedin|\bli\b/i },
  { icon: '🎮', pattern: /discord/i },
  { icon: '🎼', pattern: /spotify/i },
  { icon: '🎮', pattern: /twitch/i },
  { icon: '📌', pattern: /pinterest/i },
  { icon: '🧵', pattern: /threads/i },
  { icon: '🐦', pattern: /twitter|\bx\b/i },
];

export const matchPlatformIcon = (name?: string | null): string | null => {
  if (!name || typeof name !== 'string') return null;
  for (const matcher of PLATFORM_MATCHERS) {
    if (matcher.pattern.test(name)) return matcher.icon;
  }
  return null;
};

export const getServiceIcon = (service: IconSource) => {
  if (!service) return '✨';

  if (service.icon) return service.icon;
  if (service.categories?.icon) return service.categories.icon;
  if (service.platforms?.icon) return service.platforms.icon;
  if (service.categories?.platforms?.icon) return service.categories.platforms.icon;

  const candidates = [
    service.platforms?.name,
    service.categories?.platforms?.name,
    service.categories?.name,
    service.category,
    service.name,
  ];

  for (const candidate of candidates) {
    const matched = matchPlatformIcon(candidate);
    if (matched) return matched;
  }

  return '✨';
};

export const getPlatformIcon = (name: string) => matchPlatformIcon(name) || '🌟';