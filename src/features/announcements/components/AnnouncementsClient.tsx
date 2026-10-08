'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Trash2, Edit, PlusCircle, Megaphone, X, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { createAnnouncement, updateAnnouncement, deleteAnnouncement } from '@/features/announcements/actions';
import { useRouter } from 'next/navigation';
import { ClientPortal } from '@/components/ui/client-portal';
import { useModalDismiss } from '@/lib/shared/use-modal-dismiss';
import { cn } from '@/lib/shared/utils';

interface Announcement {
  id: string;
  title: string;
  content: string;
  type: 'info' | 'warning' | 'success' | 'promotion';
  is_active: boolean;
  created_at: string;
}

interface AnnouncementsClientProps {
  initialAnnouncements: Announcement[];
}

export default function AnnouncementsClient({ initialAnnouncements }: AnnouncementsClientProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentAnnouncement, setCurrentAnnouncement] = useState<Announcement | null>(null);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<Partial<Announcement>>({
    title: '',
    content: '',
    type: 'info',
    is_active: true
  });
  const router = useRouter();
  const modalRef = useModalDismiss<HTMLDivElement>(isModalOpen, () => setIsModalOpen(false));

  const handleOpenCreate = () => {
    setCurrentAnnouncement(null);
    setFormData({
      title: '',
      content: '',
      type: 'info',
      is_active: true
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (announcement: Announcement) => {
    setCurrentAnnouncement(announcement);
    setFormData({
      title: announcement.title,
      content: announcement.content,
      type: announcement.type || 'info',
      is_active: announcement.is_active
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this announcement?')) return;
    try {
      await deleteAnnouncement(id);
      (window as any)?.bpToast?.show?.('Announcement deleted', 'success');
      router.refresh();
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to delete', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (currentAnnouncement) {
        await updateAnnouncement(currentAnnouncement.id, formData);
        (window as any)?.bpToast?.show?.('Announcement updated', 'success');
      } else {
        await createAnnouncement(formData);
        (window as any)?.bpToast?.show?.('Announcement created', 'success');
      }
      setIsModalOpen(false);
      router.refresh();
    } catch (e: any) {
      (window as any)?.bpToast?.show?.(e.message || 'Failed to save', 'error');
    } finally {
      setLoading(false);
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'warning': return <AlertTriangle className="h-5 w-5 text-amber-500" />;
      case 'success': return <CheckCircle2 className="h-5 w-5 text-emerald-500" />;
      case 'promotion': return <Megaphone className="h-5 w-5 text-purple-500" />;
      default: return <Info className="h-5 w-5 text-blue-500" />;
    }
  };

  const getTypeStyles = (type: string) => {
    switch (type) {
      case 'warning': return "bg-amber-500/5 border-amber-500/10 text-amber-500";
      case 'success': return "bg-emerald-500/5 border-emerald-500/10 text-emerald-500";
      case 'promotion': return "bg-purple-500/5 border-purple-500/10 text-purple-500";
      default: return "bg-blue-500/5 border-blue-500/10 text-blue-500";
    }
  };

  return (
    <AdminPageShell 
      title="Announcements" 
      subtitle="Broadcast news and updates to your users"
      actions={
        <Button onClick={handleOpenCreate} className="h-12 px-6 rounded-xl font-black uppercase tracking-widest text-[12px] bg-blue-600 hover:bg-blue-700 shadow-xl shadow-blue-600/30 gap-2">
          <PlusCircle className="h-5 w-5" /> Create New
        </Button>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {initialAnnouncements.length === 0 ? (
          <div className="col-span-full py-20 flex flex-col items-center justify-center text-center space-y-4">
            <div className="h-20 w-20 rounded-[2rem] bg-white/5 flex items-center justify-center text-muted-foreground/20">
              <Megaphone className="h-10 w-10" />
            </div>
            <div className="space-y-1">
              <p className="text-[15px] font-black uppercase tracking-widest text-muted-foreground">No announcements yet</p>
              <p className="text-sm text-muted-foreground/60">Create your first broadcast to engage with your users.</p>
            </div>
            <Button onClick={handleOpenCreate} variant="outline" className="h-11 rounded-xl border-white/10 text-[11px] font-black uppercase tracking-widest">
              Get Started
            </Button>
          </div>
        ) : initialAnnouncements.map((a) => (
          <div key={a.id} className="group relative border border-white/5 rounded-[2rem] bg-card/30 overflow-hidden backdrop-blur-md transition-all hover:bg-white/[0.05] hover:border-white/10 hover:scale-[1.02] hover:shadow-2xl">
            <div className="p-8 space-y-6">
              <div className="flex justify-between items-start">
                <div className={cn("h-12 w-12 rounded-2xl flex items-center justify-center border", getTypeStyles(a.type))}>
                  {getTypeIcon(a.type)}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => handleOpenEdit(a)} aria-label={`Edit announcement ${a.title}`} className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white transition-all">
                    <Edit className="h-4.5 w-4.5" />
                  </button>
                  <button onClick={() => handleDelete(a.id)} aria-label={`Delete announcement ${a.title}`} className="p-2.5 rounded-xl bg-red-500/5 hover:bg-red-500/10 text-red-500/50 hover:text-red-500 transition-all">
                    <Trash2 className="h-4.5 w-4.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-[18px] line-clamp-1">{a.title}</h3>
                  {!a.is_active && (
                     <Badge variant="outline" className="text-[9px] font-black uppercase border-white/10 bg-white/5 text-muted-foreground">Inactive</Badge>
                  )}
                </div>
                <p className="text-[14px] text-muted-foreground/80 leading-relaxed line-clamp-3 font-medium">{a.content}</p>
              </div>

              <div className="pt-4 flex items-center justify-between border-t border-white/5">
                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/40">{new Date(a.created_at).toLocaleDateString()}</span>
                <Badge variant="outline" className={cn("text-[10px] font-black uppercase tracking-[0.1em] border-none px-0", getTypeStyles(a.type).split(' ')[2])}>
                  {a.type || 'info'}
                </Badge>
              </div>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <ClientPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-md animate-in fade-in duration-300"
            onMouseDown={(e) => { if (e.target === e.currentTarget) setIsModalOpen(false); }}
          >
          <div ref={modalRef} className="bg-[#0A0A0B] w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-[500px] sm:rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden border-none sm:border border-white/10 animate-in slide-in-from-bottom-12 duration-500">
            <div className="flex justify-between items-center p-8 sm:p-10 border-b border-white/5 bg-gradient-to-b from-white/[0.02] to-transparent shrink-0">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                    <Megaphone className="h-5 w-5 text-blue-500" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black uppercase tracking-tight text-white">{currentAnnouncement ? 'Edit Broadcast' : 'New Broadcast'}</h2>
                    <p className="text-[13px] font-bold text-muted-foreground uppercase tracking-widest">Speak to your community</p>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)} 
                aria-label="Close dialog"
                className="p-2.5 bg-white/5 hover:bg-white/10 rounded-xl transition-all active:scale-90 border border-white/5"
              >
                <X size={18} className="text-muted-foreground group-hover:text-white transition-colors" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-8 sm:p-10 space-y-8 overflow-y-auto flex-1 min-h-0">
              <div className="space-y-2.5" role="group" aria-label="Announcement type">
                <span className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Type</span>
                <div className="grid grid-cols-2 gap-3">
                  {['info', 'warning', 'success', 'promotion'].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, type: type as any }))}
                      className={cn(
                        "h-12 rounded-xl border flex items-center justify-center gap-2 text-[11px] font-black uppercase tracking-widest transition-all active:scale-95",
                        formData.type === type 
                          ? "bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20" 
                          : "bg-white/5 border-white/10 text-muted-foreground hover:bg-white/10"
                      )}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <label htmlFor="announcement-title" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Title</label>
                <input
                  id="announcement-title"
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  required
                  placeholder="e.g. Major Update Available"
                  className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl px-4 text-[15px] font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none"
                />
              </div>

              <div className="space-y-2.5">
                <label htmlFor="announcement-content" className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 ml-1">Message Content</label>
                <textarea
                  id="announcement-content"
                  value={formData.content}
                  onChange={(e) => setFormData(prev => ({ ...prev, content: e.target.value }))}
                  required
                  rows={4}
                  placeholder="Describe what's new..."
                  className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] p-4 text-[15px] font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
                <div className="space-y-0.5">
                   <p className="text-[12px] font-black uppercase tracking-widest">Active Status</p>
                   <p className="text-[10px] text-muted-foreground font-bold uppercase">Visibility on user dashboard</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    aria-label="Active status"
                    checked={formData.is_active}
                    onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-white/10 rounded-full border border-white/10 peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-muted-foreground after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600 peer-checked:after:bg-white"></div>
                </label>
              </div>

              <div className="pt-4 flex gap-4">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setIsModalOpen(false)} 
                  className="flex-1 h-12 rounded-xl font-black uppercase tracking-widest text-[11px] hover:bg-white/5 transition-all"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading} 
                  className="flex-[2] h-12 px-6 rounded-xl font-black uppercase tracking-widest text-[11px] bg-blue-600 hover:bg-blue-700 text-white shadow-xl shadow-blue-600/30 transition-all active:scale-95"
                >
                  {loading ? 'Saving...' : (currentAnnouncement ? 'Update Broadcast' : 'Post Announcement')}
                </Button>
              </div>
            </form>
          </div>
          </div>
        </ClientPortal>
      )}
    </AdminPageShell>
  );
}
