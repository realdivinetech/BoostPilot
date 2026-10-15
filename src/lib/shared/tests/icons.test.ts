import { describe, it, expect } from 'vitest';
import { getServiceIcon, getPlatformIcon, matchPlatformIcon } from '../icons';

describe('matchPlatformIcon', () => {
  it('detects a platform named anywhere in a string', () => {
    expect(matchPlatformIcon('Telegram Views 99% Drop')).toBe('✈️');
    expect(matchPlatformIcon('Instagram Premium Likes')).toBe('📸');
    expect(matchPlatformIcon('TikTok Views')).toBe('🎵');
    expect(matchPlatformIcon('YouTube Subscribers')).toBe('🎥');
  });

  it('matches common abbreviations', () => {
    expect(matchPlatformIcon('TG Members')).toBe('✈️');
    expect(matchPlatformIcon('IG Followers')).toBe('📸');
    expect(matchPlatformIcon('YT Views')).toBe('🎥');
  });

  it('returns null when no platform is present', () => {
    expect(matchPlatformIcon('Generic Promo Views')).toBeNull();
    expect(matchPlatformIcon('')).toBeNull();
    expect(matchPlatformIcon(null)).toBeNull();
  });
});

describe('getServiceIcon', () => {
  it('falls back to the service name when neither platform nor category names a platform', () => {
    expect(getServiceIcon({ name: 'Telegram Members [60 Days]' })).toBe('✈️');
    expect(
      getServiceIcon({
        name: 'Telegram Members [60 Days]',
        categories: { name: 'Growth Pack' },
      })
    ).toBe('✈️');
  });

  it('lets an explicit category name win over the service name', () => {
    expect(
      getServiceIcon({
        name: 'Telegram Members [60 Days]',
        categories: { name: 'Instagram Growth' },
      })
    ).toBe('📸');
  });

  it('uses the category name when the service name has no platform', () => {
    const icon = getServiceIcon({
      name: 'Premium Members 1000',
      categories: { name: 'Telegram' },
    });
    expect(icon).toBe('✈️');
  });

  it('uses the raw category string when there is no category join', () => {
    expect(getServiceIcon({ name: 'Some Pack', category: 'Telegram' })).toBe('✈️');
  });

  it('prefers an explicit service icon over name detection', () => {
    expect(getServiceIcon({ icon: '🔥', name: 'Telegram Members' })).toBe('🔥');
  });

  it('prefers an explicit category icon over the service name', () => {
    expect(
      getServiceIcon({ name: 'Telegram Members', categories: { icon: '📦', name: 'Instagram' } })
    ).toBe('📦');
  });

  it('prefers a platform icon over name detection', () => {
    expect(getServiceIcon({ name: 'Telegram Members', platforms: { icon: '⭐', name: 'Other' } })).toBe('⭐');
  });

  it('falls back to sparkle when nothing identifies a platform', () => {
    expect(getServiceIcon({ name: 'Generic Pack' })).toBe('✨');
    expect(getServiceIcon(null as any)).toBe('✨');
  });
});

describe('getPlatformIcon', () => {
  it('returns the same icon as service detection for a given platform', () => {
    expect(getPlatformIcon('Telegram')).toBe(getServiceIcon({ name: 'x Telegram' }));
    expect(getPlatformIcon('Instagram')).toBe('📸');
  });

  it('falls back to a star for unknown platforms', () => {
    expect(getPlatformIcon('SomethingElse')).toBe('🌟');
  });
});