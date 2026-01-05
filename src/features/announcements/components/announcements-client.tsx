'use client';

import { useState } from 'react';
import { Bell, Plus, Trash2, Pencil, Megaphone, X, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { createAnnouncement, updateAnnouncement, deleteAnnouncement } from '@/features/announcements/actions';
import AdminPageShell from '@/features/admin/components/AdminPageShell';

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
        <Button onClick={handleOpenAdd} className="gap-2 h-8 px-4 rounded-lg font-black uppercase tracking-widest text-[9px]">
          <Plus className="h-3.5 w-3.5" /> New Announcement
        </Button>
      }
    >
      <div className="grid gap-3">
        {initialAnnouncements.length === 0 ? (
          <div className="text-center py-12 bg-muted/50 rounded-xl border-2 border-dashed">
            <Megaphone className="h-10 w-10 text-muted-foreground/20 mx-auto mb-3" />
            <h3 className="font-bold text-muted-foreground text-sm">No announcements yet</h3>
            <p className="text-[10px] text-muted-foreground mb-3">Create your first update for mini app users.</p>
            <Button onClick={handleOpenAdd} variant="outline" className="gap-2 h-8 text-[9px] uppercase font-black">
              <Plus className="h-3.5 w-3.5" /> Create Announcement
            </Button>
          </div>
        ) : (
          initialAnnouncements.map((ann) => (
            <div key={ann.id} className="p-3 bg-card border rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 group">
              <div className="flex items-start gap-3">
                <div className={`mt-0.5 p-1.5 rounded-md shrink-0 ${
                  ann.type === 'promotion' ? 'bg-blue-500/10 text-blue-500' : 
                  ann.type === 'warning' ? 'bg-amber-500/10 text-amber-500' :
                  ann.type === 'success' ? 'bg-green-500/10 text-green-500' :
                  'bg-muted text-muted-foreground'
                }`}>
                  <Bell className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                    <h3 className="font-bold text-sm truncate">{ann.title}</h3>
                    <div className="flex gap-1">
                      <Badge variant={ann.is_active ? 'default' : 'secondary'} className="uppercase text-[7px] font-black px-1 py-0 h-3.5">
                        {ann.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                      <Badge variant="outline" className="uppercase text-[7px] font-black px-1 py-0 h-3.5">
                        {ann.type}
                      </Badge>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-2 max-w-2xl leading-relaxed">{ann.content}</p>
                  <div className="mt-1.5 text-[7px] font-bold text-muted-foreground/60 uppercase tracking-widest flex flex-wrap gap-x-2">
                    <span>Created {new Date(ann.created_at).toLocaleDateString()}</span>
                    <span className="hidden xs:inline">•</span>
                    <span>Updated {new Date(ann.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity justify-end border-t sm:border-t-0 pt-2 sm:pt-0">
                <Button onClick={() => handleOpenEdit(ann)} variant="ghost" size="icon" className="h-7 w-7 rounded-md">
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button onClick={() => handleDelete(ann.id)} variant="ghost" size="icon" className="h-7 w-7 rounded-md text-red-500 hover:text-red-600 hover:bg-red-500/10">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="bg-background rounded-xl shadow-2xl w-full max-w-sm overflow-hidden border">
            <div className="flex justify-between items-center p-4 border-b">
              <h2 className="text-base font-black uppercase tracking-tight">{currentAnn ? 'Edit Announcement' : 'New Announcement'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-1.5 hover:bg-accent rounded-full transition-colors">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div className="space-y-1.5">
                <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Title</label>
                <input
                  name="title"
                  value={formData.title || ''}
                  onChange={handleChange}
                  required
                  placeholder="e.g. Server Maintenance"
                  className="w-full h-9 bg-muted/50 border-none rounded-lg px-3 text-[11px] font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Type</label>
                <select
                  name="type"
                  value={formData.type || 'info'}
                  onChange={handleChange}
                  className="w-full h-9 bg-muted/50 border-none rounded-lg px-3 text-[11px] font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none appearance-none"
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="success">Success</option>
                  <option value="promotion">Promotion</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground ml-1">Content</label>
                <textarea
                  name="content"
                  value={formData.content || ''}
                  onChange={handleChange}
                  required
                  rows={3}
                  placeholder="Detailed message for users..."
                  className="w-full bg-muted/50 border-none rounded-lg p-3 text-[11px] font-medium focus:ring-1 focus:ring-blue-500 transition-all outline-none resize-none leading-relaxed"
                />
              </div>
              <div className="flex items-center justify-between bg-muted/30 p-3 rounded-lg">
                <label className="text-[8px] font-black uppercase tracking-widest text-muted-foreground" htmlFor="is_active">Active Status</label>
                <input
                  type="checkbox"
                  id="is_active"
                  name="is_active"
                  checked={formData.is_active || false}
                  onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                  className="w-4 h-4 rounded-md border-none bg-muted focus:ring-blue-500"
                />
              </div>
              <div className="pt-1">
                <Button type="submit" className="w-full h-10 rounded-lg font-black uppercase tracking-widest text-[10px] gap-2" disabled={loading}>
                  {loading ? 'Processing...' : (
                    <>
                      <Check className="h-3.5 w-3.5" /> {currentAnn ? 'Update' : 'Create'}
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminPageShell>
  );
}
