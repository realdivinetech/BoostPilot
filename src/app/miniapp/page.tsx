'use client';

import dynamic from 'next/dynamic';

const MiniAppContent = dynamic(() => import('@/features/miniapp/components/MiniAppContent'), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
        <span className="text-muted-foreground text-xs font-black uppercase tracking-widest">Loading Engine</span>
      </div>
    </div>
  ),
});

export default function MiniAppPage() {
  return <MiniAppContent />;
}
