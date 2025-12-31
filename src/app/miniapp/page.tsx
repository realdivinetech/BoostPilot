'use client';

import dynamic from 'next/dynamic';

const MiniAppContent = dynamic(() => import('@/features/miniapp/components/MiniAppContent'), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin"></div>
        <span className="text-white/40 text-xs font-black uppercase tracking-widest">Loading Engine</span>
      </div>
    </div>
  ),
});

export default function MiniAppPage() {
  return <MiniAppContent />;
}
