import { describe, it, expect } from 'vitest';
import { getOrderDisplayName, isOrderReorderable, REMOVED_SERVICE_LABEL } from '../utils';

describe('getOrderDisplayName', () => {
  it('prefers the live service name', () => {
    expect(getOrderDisplayName({ services: { name: 'Instagram Likes' }, service_name: 'Old Name' })).toBe('Instagram Likes');
  });

  it('falls back to the snapshot when the service no longer exists', () => {
    expect(getOrderDisplayName({ service_name: 'Instagram Likes' })).toBe('Instagram Likes');
  });

  it('falls back to a clear label when nothing is known', () => {
    expect(getOrderDisplayName({})).toBe(REMOVED_SERVICE_LABEL);
    expect(getOrderDisplayName(null)).toBe(REMOVED_SERVICE_LABEL);
    expect(getOrderDisplayName(undefined)).toBe(REMOVED_SERVICE_LABEL);
  });

  it('treats empty names as unknown', () => {
    expect(getOrderDisplayName({ services: { name: '' }, service_name: '' })).toBe(REMOVED_SERVICE_LABEL);
  });
});

describe('isOrderReorderable', () => {
  const services = [{ id: 1 }, { id: 2 }];

  it('is true when the referenced service still exists', () => {
    expect(isOrderReorderable({ service_id: 1 }, services)).toBe(true);
  });

  it('is false when the service was deleted', () => {
    expect(isOrderReorderable({ service_id: 999 }, services)).toBe(false);
  });

  it('is false when service_id was nulled or services are unavailable', () => {
    expect(isOrderReorderable({ service_id: null }, services)).toBe(false);
    expect(isOrderReorderable({ service_id: 1 }, null)).toBe(false);
  });
});
