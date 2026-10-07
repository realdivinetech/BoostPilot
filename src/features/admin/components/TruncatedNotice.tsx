import { AlertTriangle } from 'lucide-react';

/**
 * Shown when an admin list was capped at the server-side fetch limit.
 *
 * The three admin list pages (orders, deposits, tickets) previously pulled every
 * row on every page load. They now fetch a bounded, newest-first window. This
 * banner exists so the cap is never silent — without it an admin would assume
 * "0 results" meant "no data" when it really meant "outside the loaded window".
 *
 * Search and status filters in these tables operate client-side, so they only
 * apply within the loaded window.
 */
export function TruncatedNotice({ resource, loaded }: { resource: string; loaded: number }) {
  return (
    <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
      <p className="text-[12px] font-bold leading-relaxed text-amber-700 dark:text-amber-400">
        Showing the newest {loaded.toLocaleString()} {resource}. Search and filters apply to this
        window only &mdash; older records are not loaded.
      </p>
    </div>
  );
}
