import { vi } from 'vitest';

export const useRouter = vi.fn(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  refresh: vi.fn(),
}));

export const useSearchParams = vi.fn(() => {
  const params = new URLSearchParams();
  return {
    get: (key: string) => params.get(key),
  } as any;
});

