'use client';

import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

interface ClientPortalProps {
  children: React.ReactNode;
  selector?: string;
}

const noop = () => () => {};

/**
 * Portal children can only be attached after hydration, so we read "am I
 * mounted?" from a subscription instead of flipping a `useState` inside an
 * effect (which schedules a cascading re-render).
 */
export function ClientPortal({ children, selector = 'body' }: ClientPortalProps) {
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

  if (!mounted) return null;

  const element = document.querySelector(selector);
  if (!element) return null;

  return createPortal(children, element);
}
