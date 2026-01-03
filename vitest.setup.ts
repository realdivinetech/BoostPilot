import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Mock Telegram WebApp
vi.mock('@twa-dev/sdk', () => ({
  default: {
    ready: vi.fn(),
    expand: vi.fn(),
    setHeaderColor: vi.fn(),
    HapticFeedback: {
      impactOccurred: vi.fn(),
      notificationOccurred: vi.fn(),
      selectionChanged: vi.fn(),
    },
    initData: 'test-init-data',
    initDataUnsafe: {
      user: {
        id: 12345678,
        first_name: 'Test',
        last_name: 'User',
        username: 'testuser',
      },
    },
    showAlert: vi.fn(),
    showConfirm: vi.fn(),
    close: vi.fn(),
  },
}));

// Mock Next.js router
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

// Mock lucide-react to save memory in tests
vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('lucide-react')>();
  const mocked: any = {};
  for (const key of Object.keys(actual)) {
    mocked[key] = () => null;
  }
  return mocked;
});
