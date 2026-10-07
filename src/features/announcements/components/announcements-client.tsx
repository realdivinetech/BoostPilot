'use client';

import { useState } from 'react';
import { Bell, Plus, Trash2, Pencil, Megaphone, X, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { createAnnouncement, updateAnnouncement, deleteAnnouncement } from '@/features/announcements/actions';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { ClientPortal } from '@/components/ui/client-portal';
import { useModalDismiss } from '@/components/use-modal-dismiss';

interface Announcement {
  id: string;
  title: string;
  content: string;
  type: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface AnnouncementsClientProps {
  initialAnnouncements: Announcement[];
}

export default function AnnouncementsClient({ initialAnnouncements }: AnnouncementsClientProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentAnn, setCurrentAnn] = useState<Announcement | null>(null);
  const [formData, setFormData] = useState<Partial<Announcement>>({
    title: '',
    content: '',
    type: 'info',
    is_active: true
  });
  const [loading, setLoading] = useState(false);
  const modalRef = useModalDismiss<HTMLDivElement>(isModalOpen, () => setIsModalOpen(false));

  const handleOpenAdd = () => {
    setCurrentAnn(null);
    setFormData({
      title: '',
      content: '',
      type: 'info',
      is_active: true
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (ann: Announcement) => {
    setCurrentAnn(ann);
    setFormData({ ...ann });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this announcement?')) {
      try {
        setLoading(true);
        await deleteAnnouncement(id);
      } catch (e: any) {
        alert(e.message || 'Failed to delete');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (currentAnn) {
        await updateAnnouncement(currentAnn.id, formData);
      } else {
        await createAnnouncement(formData);
      }
      setIsModalOpen(false);
    } catch (e: any) {
      alert(e.message || 'Failed to save');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    let val: any = value;
    if (type === 'checkbox') {
      val = (e.target as HTMLInputElement).checked;
    }
    setFormData(prev => ({ ...prev, [name]: val }));
  };

  return (
    <AdminPageShell
      title="Announcements"
      subtitle="Manage notifications for the mini app."
      actions={
        <Button onClick={handleOpenAdd} className="gap-3 h-12 px-7 rounded-xl font-black uppercase tracking-widest text-[13px] shadow-xl shadow-blue-600/30">
          <Plus className="h-5 w-5" /> New Announcement
        </Button>
      }
    >
      <div className="grid gap-6">
        {initialAnnouncements.length === 0 ? (
          <div className="text-center py-24 bg-muted/50 rounded-2xl border-2 border-dashed border-white/10">
            <Megaphone className="h-16 w-16 text-muted-foreground/20 mx-auto mb-6" />
            <h3 className="font-black text-muted-foreground text-xl uppercase tracking-tight">No announcements yet</h3>
            <p className="text-[14px] text-muted-foreground mb-8 font-medium">Create your first update for mini app users.</p>
            <Button onClick={handleOpenAdd} variant="outline" className="gap-3 h-12 text-[13px] uppercase font-black px-8 rounded-xl shadow-lg">
              <Plus className="h-5 w-5" /> Create Announcement
            </Button>
          </div>
        ) : (
          initialAnnouncements.map((ann) => (
            <div key={ann.id} className="p-6 bg-card border rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-6 group transition-all hover:border-blue-500/40 hover:shadow-xl hover:shadow-blue-500/5">
              <div className="flex items-start gap-5">
                <div className={`mt-0.5 p-3 rounded-xl shrink-0 ${
                  ann.type === 'promotion' ? 'bg-blue-500/10 text-blue-500 shadow-lg shadow-blue-500/10' : 
                  ann.type === 'warning' ? 'bg-amber-500/10 text-amber-500 shadow-lg shadow-amber-500/10' :
                  ann.type === 'success' ? 'bg-green-500/10 text-green-500 shadow-lg shadow-green-500/10' :
                  'bg-muted text-muted-foreground'
                }`}>
                  <Bell className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3 mb-1.5">
                    <h3 className="font-black text-lg truncate tracking-tight">{ann.title}</h3>
                    <div className="flex gap-2">
                      <Badge variant={ann.is_active ? 'default' : 'secondary'} className="uppercase text-[11px] font-black px-2.5 py-1 rounded-lg">
                        {ann.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                      <Badge variant="outline" className="uppercase text-[11px] font-black px-2.5 py-1 rounded-lg border-white/10">
                        {ann.type}
                      </Badge>
                    </div>
                  </div>
                  <p className="text-[15px] text-muted-foreground line-clamp-2 max-w-2xl leading-relaxed font-medium">{ann.content}</p>
                  <div className="mt-3 text-[11px] font-black text-muted-foreground/60 uppercase tracking-widest flex flex-wrap gap-x-4">
                    <span>Created {new Date(ann.created_at).toLocaleDateString()}</span>
                    <span className="hidden xs:inline text-muted-foreground/20">•</span>
                    <span>Updated {new Date(ann.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-all justify-end border-t sm:border-t-0 pt-4 sm:pt-0">
                <Button onClick={() => handleOpenEdit(ann)} aria-label={`Edit announcement ${ann.title}`} variant="ghost" size="icon" className="h-11 w-11 rounded-xl hover:bg-white/10">
                  <Pencil className="h-5 w-5" />
                </Button>
                <Button onClick={() => handleDelete(ann.id)} aria-label={`Delete announcement ${ann.title}`} variant="ghost" size="icon" className="h-11 w-11 rounded-xl text-red-500 hover:text-red-600 hover:bg-red-500/10">
                  <Trash2 className="h-5 w-5" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {isModalOpen && (
        <ClientPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-md animate-in fade-in duration-300"
            onMouseDown={(e) => { if (e.target === e.currentTarget) setIsModalOpen(false); }}
          >
            <div ref={modalRef} className="bg-background w-full max-w-[450px] h-auto max-h-[92vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-white/10 animate-in zoom-in-95 duration-300">
              <div className="flex justify-between items-center p-7 sm:p-8 border-b border-white/5 bg-muted/30 shrink-0">
              <div>
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight">{currentAnn ? 'Edit Announcement' : 'New Announcement'}</h2>
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">Notification details</p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)} 
                aria-label="Close dialog"
                className="p-2.5 hover:bg-white/10 rounded-full transition-all active:scale-90"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-7 sm:p-9 space-y-6 overflow-y-auto flex-1 min-h-0 custom-scrollbar">
              <div className="space-y-2.5">
                <label htmlFor="announcement-list-title" className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">Title</label>
                <input
                  id="announcement-list-title"
                  name="title"
                  value={formData.title || ''}
                  onChange={handleChange}
                  required
                  placeholder="e.g. Server Maintenance"
                  className="w-full h-12 bg-muted/50 border border-white/5 rounded-xl px-4 text-[14px] font-bold focus:ring-2 focus:ring-blue-500/50 transition-all outline-none"
                />
              </div>
              <div className="space-y-2.5">
                <label htmlFor="announcement-list-type" className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">Type</label>
                <div className="relative">
                  <select
                    id="announcement-list-type"
                    name="type"
                    value={formData.type || 'info'}
                    onChange={handleChange}
                    className="w-full h-12 bg-muted/50 border border-white/5 rounded-xl px-4 text-[14px] font-bold focus:ring-2 focus:ring-blue-500/50 transition-all outline-none appearance-none cursor-pointer"
                  >
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="success">Success</option>
                    <option value="promotion">Promotion</option>
                  </select>
                </div>
              </div>
              <div className="space-y-2.5">
                <label htmlFor="announcement-list-content" className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">Content</label>
                <textarea
                  id="announcement-list-content"
                  name="content"
                  value={formData.content || ''}
                  onChange={handleChange}
                  required
                  rows={4}
                  placeholder="Detailed message for users..."
                  className="w-full bg-muted/50 border border-white/5 rounded-xl p-4 text-[14px] font-bold focus:ring-2 focus:ring-blue-500/50 transition-all outline-none resize-none leading-relaxed min-h-[120px]"
                />
              </div>
              <div className="flex items-center justify-between bg-muted/30 p-5 rounded-xl border border-white/5">
                <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground" htmlFor="is_active">Active Status</label>
                <input
                  type="checkbox"
                  id="is_active"
                  name="is_active"
                  checked={formData.is_active || false}
                  onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                  className="w-5 h-5 rounded-lg border-none bg-muted focus:ring-blue-500/50 text-blue-500 cursor-pointer"
                />
              </div>
              <div className="pt-6 flex gap-3">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setIsModalOpen(false)} 
                  className="flex-1 h-12 rounded-xl font-black uppercase tracking-widest text-[11px]"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={loading} 
                  className="flex-[2] h-12 rounded-xl font-black uppercase tracking-widest text-[11px] shadow-xl shadow-blue-500/20 gap-3 bg-blue-600 hover:bg-blue-700 transition-all"
                >
                  {loading ? 'Processing...' : (
                    <>
                      <Check className="h-4 w-4" /> {currentAnn ? 'Save Changes' : 'Create Announcement'}
                    </>
                  )}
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
