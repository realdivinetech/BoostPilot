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
        <Button onClick={handleOpenAdd} className="gap-2">
          <Plus className="h-4 w-4" /> New Announcement
        </Button>
      }
    >
      <div className="grid gap-4">
        {initialAnnouncements.length === 0 ? (
          <div className="text-center py-20 bg-muted/50 rounded-xl border-2 border-dashed">
            <Megaphone className="h-12 w-12 text-muted-foreground/20 mx-auto mb-4" />
            <h3 className="font-bold text-muted-foreground">No announcements yet</h3>
            <p className="text-sm text-muted-foreground mb-4">Create your first update for mini app users.</p>
            <Button onClick={handleOpenAdd} variant="outline" className="gap-2">
              <Plus className="h-4 w-4" /> Create Announcement
            </Button>
          </div>
        ) : (
          initialAnnouncements.map((ann) => (
            <div key={ann.id} className="p-4 md:p-5 bg-card border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 group">
              <div className="flex items-start gap-4">
                <div className={`mt-1 p-2 rounded-lg shrink-0 ${
                  ann.type === 'promotion' ? 'bg-blue-500/10 text-blue-500' : 
                  ann.type === 'warning' ? 'bg-amber-500/10 text-amber-500' :
                  ann.type === 'success' ? 'bg-green-500/10 text-green-500' :
                  'bg-muted text-muted-foreground'
                }`}>
                  <Bell className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className="font-bold text-base md:text-lg truncate">{ann.title}</h3>
                    <div className="flex gap-1">
                      <Badge variant={ann.is_active ? 'default' : 'secondary'} className="uppercase text-[9px] font-black">
                        {ann.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                      <Badge variant="outline" className="uppercase text-[9px] font-black">
                        {ann.type}
                      </Badge>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2 max-w-2xl">{ann.content}</p>
                  <div className="mt-2 text-[9px] font-medium text-muted-foreground uppercase tracking-widest flex flex-wrap gap-x-2">
                    <span>Created {new Date(ann.created_at).toLocaleDateString()}</span>
                    <span className="hidden xs:inline">•</span>
                    <span>Updated {new Date(ann.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity justify-end border-t sm:border-t-0 pt-2 sm:pt-0">
                <Button onClick={() => handleOpenEdit(ann)} variant="ghost" size="icon" className="h-8 w-8">
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button onClick={() => handleDelete(ann.id)} variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-500/10">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="bg-background rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border">
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-black uppercase tracking-tight">{currentAnn ? 'Edit Announcement' : 'New Announcement'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-accent rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Title</label>
                <input
                  name="title"
                  value={formData.title || ''}
                  onChange={handleChange}
                  required
                  placeholder="e.g. Server Maintenance"
                  className="w-full h-11 bg-muted/50 border-none rounded-xl px-4 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Type</label>
                <select
                  name="type"
                  value={formData.type || 'info'}
                  onChange={handleChange}
                  className="w-full h-11 bg-muted/50 border-none rounded-xl px-4 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none"
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="success">Success</option>
                  <option value="promotion">Promotion</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Content</label>
                <textarea
                  name="content"
                  value={formData.content || ''}
                  onChange={handleChange}
                  required
                  rows={4}
                  placeholder="Detailed message for users..."
                  className="w-full bg-muted/50 border-none rounded-xl p-4 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none resize-none"
                />
              </div>
              <div className="flex items-center justify-between bg-muted/30 p-4 rounded-xl">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground" htmlFor="is_active">Active Status</label>
                <input
                  type="checkbox"
                  id="is_active"
                  name="is_active"
                  checked={formData.is_active || false}
                  onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                  className="w-5 h-5 rounded-lg border-none bg-muted focus:ring-blue-500"
                />
              </div>
              <div className="pt-2">
                <Button type="submit" className="w-full h-12 rounded-xl font-black uppercase tracking-widest gap-2" disabled={loading}>
                  {loading ? 'Processing...' : (
                    <>
                      <Check className="h-4 w-4" /> {currentAnn ? 'Update' : 'Create'}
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
