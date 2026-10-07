'use client';

import { useState, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  Copy, 
  Check, 
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Calendar,
  HardDrive
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { uploadMedia, deleteMedia } from '../actions';
import { toast } from '@/lib/shared/utils';
import Image from 'next/image';

interface MediaItem {
  id: string;
  file_name: string;
  file_path: string;
  file_url: string;
  file_type: string;
  file_size: number;
  width: number | null;
  height: number | null;
  created_at: string;
}

interface MediaClientProps {
  initialMedia: MediaItem[];
}

export default function MediaClient({ initialMedia }: MediaClientProps) {
  const [media, setMedia] = useState<MediaItem[]>(initialMedia);
  const [searchQuery, setSearchQuery] = useState('');
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredMedia = useMemo(() => {
    return media.filter(item => 
      item.file_name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [media, searchQuery]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Only images are allowed');
      return;
    }

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', file);
      
      const newMedia = await uploadMedia(formData);
      setMedia(prev => [newMedia, ...prev]);
      toast.success('Image uploaded successfully');
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (item: MediaItem) => {
    if (!confirm(`Are you sure you want to delete "${item.file_name}"?`)) return;

    try {
      setDeletingId(item.id);
      await deleteMedia(item.id, item.file_path);
      setMedia(prev => prev.filter(m => m.id !== item.id));
      toast.success('Image deleted');
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Failed to delete image');
    } finally {
      setDeletingId(null);
    }
  };

  const copyToClipboard = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    toast.success('URL copied to clipboard');
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <AdminPageShell
      title="Media Library"
      subtitle="Manage your icons, logos, and images"
      actions={
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={20} />
            <input
              type="text"
              placeholder="Search images..."
              aria-label="Search images"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-11 pr-4 h-12 w-full sm:w-80 bg-muted/50 border border-white/10 rounded-xl text-[15px] focus:ring-2 focus:ring-blue-500/50 outline-none transition-all font-medium"
            />
          </div>
          <label htmlFor="media-upload-main" className="cursor-pointer">
            <Button disabled={uploading} className="h-12 px-8 gap-3 rounded-xl font-black uppercase tracking-widest text-[13px] shadow-lg shadow-blue-600/20 pointer-events-none">
              {uploading ? <Loader2 size={20} className="animate-spin" /> : <Plus size={20} />}
              Upload Image
            </Button>
            <input
              id="media-upload-main"
              type="file"
              className="hidden"
              accept="image/*"
              onChange={handleFileUpload}
              disabled={uploading}
            />
          </label>
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filteredMedia.map((item) => (
          <div 
            key={item.id}
            className="group relative flex flex-col bg-muted/30 border border-white/5 rounded-2xl overflow-hidden hover:border-blue-500/30 transition-all shadow-sm"
          >
            {/* Image Preview */}
            <div className="relative aspect-video bg-black/20 flex items-center justify-center group-hover:bg-black/40 transition-colors">
              <Image
                src={item.file_url}
                alt={item.file_name}
                fill
                className="object-contain p-4"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              />
              
              {/* Quick Actions Overlay */}
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex items-center justify-center gap-4">
                <Button 
                  size="icon" 
                  variant="secondary" 
                  className="h-11 w-11 rounded-full shadow-xl"
                  aria-label={`Open ${item.file_name} in a new tab`}
                  onClick={() => window.open(item.file_url, '_blank')}
                >
                  <ExternalLink size={20} />
                </Button>
                <Button 
                  size="icon" 
                  variant="secondary" 
                  className="h-11 w-11 rounded-full shadow-xl"
                  aria-label={`Copy URL for ${item.file_name}`}
                  onClick={() => copyToClipboard(item.file_url, item.id)}
                >
                  {copiedId === item.id ? <Check size={20} className="text-green-500" /> : <Copy size={20} />}
                </Button>
                <Button 
                  size="icon" 
                  variant="destructive" 
                  className="h-11 w-11 rounded-full shadow-xl"
                  aria-label={`Delete ${item.file_name}`}
                  onClick={() => handleDelete(item)}
                  disabled={deletingId === item.id}
                >
                  {deletingId === item.id ? <Loader2 size={20} className="animate-spin" /> : <Trash2 size={20} />}
                </Button>
              </div>
            </div>

            {/* Info */}
            <div className="p-6 space-y-5">
              <div className="space-y-2">
                <h3 className="text-[17px] font-black tracking-tight truncate text-foreground" title={item.file_name}>
                  {item.file_name}
                </h3>
                <div className="flex items-center gap-2.5 text-[12px] text-muted-foreground font-black uppercase tracking-widest">
                  <span className="bg-blue-500/10 text-blue-500 px-2.5 py-1 rounded-lg">
                    {item.file_type.split('/')[1]}
                  </span>
                  <span>{item.width && item.height ? `${item.width}x${item.height}` : 'N/A'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center gap-2.5 text-[13px] font-bold text-muted-foreground bg-white/5 rounded-xl px-4 py-2.5">
                  <HardDrive size={16} className="shrink-0 text-blue-500/50" />
                  <span className="truncate">{formatFileSize(item.file_size)}</span>
                </div>
                <div className="flex items-center gap-2.5 text-[13px] font-bold text-muted-foreground bg-white/5 rounded-xl px-4 py-2.5">
                  <Calendar size={16} className="shrink-0 text-blue-500/50" />
                  <span className="truncate">{new Date(item.created_at).toLocaleDateString()}</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 text-[12px] font-mono text-muted-foreground/50 bg-black/20 rounded-xl px-4 py-2.5 truncate border border-white/5">
                <span className="shrink-0 opacity-50 select-none font-bold uppercase tracking-tighter">URL:</span>
                <span className="truncate">{item.file_url}</span>
              </div>
            </div>
          </div>
        ))}

        {filteredMedia.length === 0 && (
          <div className="col-span-full py-40 flex flex-col items-center justify-center text-center space-y-8">
            <div className="p-10 rounded-full bg-muted/50 text-muted-foreground/30 ring-1 ring-white/5">
              <ImageIcon size={72} strokeWidth={1} />
            </div>
            <div className="space-y-3">
              <h3 className="text-2xl font-black uppercase tracking-tight text-foreground">No images found</h3>
              <p className="text-[17px] font-bold text-muted-foreground/60 max-w-sm mx-auto">
                {searchQuery ? `We couldn't find any images matching "${searchQuery}"` : "Your media library is currently empty. Start by uploading some assets."}
              </p>
            </div>
            {!searchQuery && (
              <label htmlFor="media-upload-empty" className="cursor-pointer">
                <Button variant="outline" disabled={uploading} className="h-12 px-10 gap-3 rounded-xl font-black uppercase tracking-widest text-[13px] pointer-events-none">
                  <Plus size={20} />
                  Upload your first image
                </Button>
                <input
                  id="media-upload-empty"
                  type="file"
                  className="hidden"
                  accept="image/*"
                  onChange={handleFileUpload}
                  disabled={uploading}
                />
              </label>
            )}
          </div>
        )}
      </div>
    </AdminPageShell>
  );
}
