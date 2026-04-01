import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Set dummy env variables for tests
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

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
    BackButton: {
      show: vi.fn(),
      hide: vi.fn(),
      onClick: vi.fn(),
      offClick: vi.fn(),
    },
    MainButton: {
      show: vi.fn(),
      hide: vi.fn(),
      onClick: vi.fn(),
      offClick: vi.fn(),
      setText: vi.fn(),
      enable: vi.fn(),
      disable: vi.fn(),
      showProgress: vi.fn(),
      hideProgress: vi.fn(),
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

// JSDOM lacks scrollTo; polyfill to avoid `Not implemented: Window's scrollTo()`
window.scrollTo = vi.fn();

// Mock Next.js router
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  useSearchParams: () => ({
    get: (key: string) => {
      const params = new URLSearchParams();
      return params.get(key);
    },
  }),
}));

// Mock UI components to save memory
vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
  TableCell: ({ children }: any) => <td>{children}</td>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span>{children}</span>,
}));

vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: (props: any) => <img alt="" {...props} />,
}));

// Mock lucide-react to save memory in tests while keeping class names for selectors
vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('lucide-react')>();
  const mocked: any = {};
  for (const key of Object.keys(actual)) {
    // Return an svg with the expected class name so querySelector('svg.lucide-...') works
    const className = `lucide lucide-${key.toLowerCase()}`;
    mocked[key] = (props: any) => {
      const { className: propsClassName, ...rest } = props;
      return (
        <svg 
          className={`${className} ${propsClassName || ''}`} 
          {...rest}
        >
          <rect />
        </svg>
      );
    };
  }
  return mocked;
});
