
'use client';

import React from 'react';
import { X, Info, AlertTriangle, CheckCircle, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { markAnnouncementAsViewed } from '../actions';
import { useModalDismiss } from '@/lib/shared/use-modal-dismiss';

interface Announcement {
  id: string;
  title: string;
  content: string;
  type: 'info' | 'warning' | 'success' | 'promotion';
  created_at: string;
}

interface AnnouncementPopupProps {
  announcements: Announcement[];
  viewedAnnouncementIds: string[];
  userId: string;
  theme: 'dark' | 'light';
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
  onViewed: (announcementId: string) => void;
}

export const AnnouncementPopup: React.FC<AnnouncementPopupProps> = ({
  announcements,
  viewedAnnouncementIds,
  userId,
  theme,
  triggerHaptic,
  onViewed
}) => {
  const [currentAnnouncement, setCurrentAnnouncement] = React.useState<Announcement | null>(null);
  const [isOpen, setIsOpen] = React.useState(false);
  const [hasShownThisSession, setHasShownThisSession] = React.useState(false);

  // Latest announcement the user has not dismissed yet.
  const unseen = React.useMemo(() => {
    if (!announcements || announcements.length === 0) return null;
    return announcements.find(ann => !viewedAnnouncementIds.includes(ann.id)) ?? null;
  }, [announcements, viewedAnnouncementIds]);

  // Latch onto the first announcement of the session during render instead of
  // scheduling a second render from an effect.
  if (!hasShownThisSession && unseen) {
    setHasShownThisSession(true);
    setCurrentAnnouncement(unseen);
  }

  // Small delay to ensure the app is fully loaded
  React.useEffect(() => {
    if (!currentAnnouncement) return;
    const timer = setTimeout(() => {
      setIsOpen(true);
      triggerHaptic('medium');
    }, 1500);
    return () => clearTimeout(timer);
  }, [currentAnnouncement, triggerHaptic]);

  const handleClose = async () => {
    if (!currentAnnouncement || !userId) return;
    
    const id = currentAnnouncement.id;
    setIsOpen(false);
    triggerHaptic('light');
    
    try {
      await markAnnouncementAsViewed(id, userId);
      onViewed(id);
    } catch (error) {
      console.error('Failed to mark announcement as viewed:', error);
    }
  };

  const panelRef = useModalDismiss<HTMLDivElement>(isOpen, () => { void handleClose(); });

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'warning': return <AlertTriangle className="w-5 h-5 text-amber-500" />;
      case 'success': return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'promotion': return <Sparkles className="w-5 h-5 text-blue-500" />;
      default: return <Info className="w-5 h-5 text-blue-500" />;
    }
  };

  const getTypeStyles = (type: string) => {
    switch (type) {
      case 'warning': return theme === 'dark' ? 'from-amber-500/20 to-amber-600/20 border-amber-500/30' : 'from-amber-50 to-amber-100 border-amber-200';
      case 'success': return theme === 'dark' ? 'from-green-500/20 to-green-600/20 border-green-500/30' : 'from-green-50 to-green-100 border-green-200';
      case 'promotion': return theme === 'dark' ? 'from-blue-500/20 to-indigo-600/20 border-blue-500/30' : 'from-blue-50 to-indigo-100 border-blue-200';
      default: return theme === 'dark' ? 'from-blue-500/20 to-blue-600/20 border-blue-500/30' : 'from-blue-50 to-blue-100 border-blue-200';
    }
  };

  if (!currentAnnouncement) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm"
          onMouseDown={(e) => { if (e.target === e.currentTarget) void handleClose(); }}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={currentAnnouncement.title}
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className={`relative w-full max-w-sm overflow-hidden rounded-[2rem] border shadow-2xl bg-gradient-to-br ${getTypeStyles(currentAnnouncement.type)} ${
              theme === 'dark' ? 'bg-zinc-900' : 'bg-white'
            }`}
          >
            <div className="p-8 space-y-6">
              <div className="flex items-center justify-between">
                <div className={`p-3 rounded-2xl ${theme === 'dark' ? 'bg-white/10' : 'bg-white shadow-sm'}`}>
                  {getTypeIcon(currentAnnouncement.type)}
                </div>
                <button 
                  onClick={handleClose}
                  aria-label="Dismiss announcement"
                  className={`p-2 rounded-full transition-colors ${
                    theme === 'dark' ? 'hover:bg-white/10 text-white/40 hover:text-white' : 'hover:bg-gray-100 text-gray-400 hover:text-gray-600'
                  }`}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2">
                <h3 className={`text-xl font-black uppercase tracking-tight leading-tight ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}>
                  {currentAnnouncement.title}
                </h3>
                <div className={`h-1 w-12 rounded-full ${
                  currentAnnouncement.type === 'warning' ? 'bg-amber-500' :
                  currentAnnouncement.type === 'success' ? 'bg-green-500' :
                  'bg-blue-500'
                }`} />
              </div>

              <div className={`text-sm leading-relaxed max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar ${
                theme === 'dark' ? 'text-white/70' : 'text-gray-600'
              }`}>
                {currentAnnouncement.content}
              </div>

              <button
                onClick={handleClose}
                className={`w-full py-4 rounded-2xl text-xs font-black uppercase tracking-[0.2em] transition-all active:scale-95 shadow-lg ${
                  currentAnnouncement.type === 'warning' ? 'bg-amber-500 text-white shadow-amber-500/20' :
                  currentAnnouncement.type === 'success' ? 'bg-green-500 text-white shadow-green-500/20' :
                  'bg-blue-600 text-white shadow-blue-600/20'
                }`}
              >
                Dismiss Update
              </button>
            </div>
            
            {/* Background elements */}
            <div className={`absolute -top-24 -right-24 w-48 h-48 rounded-full blur-[80px] opacity-20 ${
              currentAnnouncement.type === 'warning' ? 'bg-amber-500' :
              currentAnnouncement.type === 'success' ? 'bg-green-500' :
              'bg-blue-500'
            }`} />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
