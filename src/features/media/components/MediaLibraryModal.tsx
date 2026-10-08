'use client';

import { useState, useEffect } from 'react';
import { X, Upload, Trash2, Check, Search, Image as ImageIcon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getMediaLibrary, uploadMedia, deleteMedia } from '@/features/media/actions';
import { ClientPortal } from '@/components/ui/client-portal';
import { useModalDismiss } from '@/lib/shared/use-modal-dismiss';
import { cn, toast } from '@/lib/shared/utils';
import Image from 'next/image';

interface MediaItem {
  id: string;
  file_name: string;
  file_path: string;
  file_url: string;
  file_type: string;
  created_at: string;
}

interface MediaLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
  currentValue?: string;
}

export default function MediaLibraryModal({ isOpen, onClose, onSelect, currentValue }: MediaLibraryModalProps) {
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUrl, setSelectedUrl] = useState(currentValue || '');
  const [loadError, setLoadError] = useState<string | null>(null);
  const panelRef = useModalDismiss<HTMLDivElement>(isOpen, onClose);

  useEffect(() => {
    if (isOpen) {
      fetchMedia();
    }
  }, [isOpen]);

  async function fetchMedia() {
    try {
      setLoading(true);
      setLoadError(null);
      const data = await getMediaLibrary();
      setMedia(data);
    } catch (error) {
      console.error('Failed to fetch media:', error);
      setLoadError('Could not load your media library. Please try again.');
      toast.error('Failed to load media library');
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', file);
      await uploadMedia(formData);
      await fetchMedia();
      toast.success('Image uploaded successfully');
    } catch (error: any) {
      console.error('Upload failed:', error);
      toast.error(error.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(e: React.MouseEvent, item: MediaItem) {
    e.stopPropagation();
    
    // First click: set confirmation state
    if (confirmDeleteId !== item.id) {
      setConfirmDeleteId(item.id);
      // Reset confirmation after 3 seconds if not clicked again
      setTimeout(() => setConfirmDeleteId(prev => prev === item.id ? null : prev), 3000);
      return;
    }

    // Second click: perform deletion
    try {
      setDeletingId(item.id);
      setConfirmDeleteId(null);
      await deleteMedia(item.id, item.file_path);
      await fetchMedia();
      toast.success('Image deleted');
      if (selectedUrl === item.file_url) setSelectedUrl('');
    } catch (error: any) {
      console.error('Delete failed:', error);
      toast.error(error.message || 'Delete failed');
    } finally {
      setDeletingId(null);
    }
  }

  const filteredMedia = media.filter(item => 
    item.file_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <ClientPortal>
      <div
        className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200"
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
      <div ref={panelRef} className="bg-background w-full max-w-4xl h-[80vh] rounded-xl shadow-2xl flex flex-col overflow-hidden border border-white/10 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex justify-between items-center p-5 border-b border-white/5 bg-muted/30 shrink-0">
          <div>
            <h2 className="text-xl font-black uppercase tracking-tight">Image Library</h2>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">Select or upload icons and logos</p>
          </div>
          <button onClick={onClose} aria-label="Close dialog" className="p-2 hover:bg-white/10 rounded-full transition-all">
            <X size={24} />
          </button>
        </div>

        {/* Toolbar */}
        <div className="p-5 border-b border-white/5 flex flex-col sm:flex-row gap-5 justify-between items-center shrink-0">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <input
              placeholder="Search images..."
              aria-label="Search images"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 bg-muted/50 border border-white/5 rounded-lg pl-11 pr-4 text-[13px] font-medium focus:ring-1 focus:ring-blue-500 outline-none"
            />
          </div>
          
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <label htmlFor="media-upload-modal" className="flex-1 sm:flex-none cursor-pointer">
              <Button 
                variant="outline" 
                className="w-full h-11 gap-2.5 px-6 border-dashed border-white/20 hover:border-blue-500/50 hover:bg-blue-500/5 transition-all text-[11px] font-black uppercase tracking-widest pointer-events-none" 
                asChild
              >
                <span>
                  {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
                  {uploading ? 'Uploading...' : 'Upload Image'}
                </span>
              </Button>
              <input 
                id="media-upload-modal"
                type="file" 
                className="hidden" 
                accept="image/*" 
                onChange={handleUpload} 
                disabled={uploading} 
              />
            </label>
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-5 bg-muted/10">
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground gap-3">
              <Loader2 className="h-10 w-10 animate-spin text-blue-500" />
              <p className="text-[11px] font-black uppercase tracking-widest">Loading Library...</p>
            </div>
          ) : loadError ? (
            <div className="h-full flex flex-col items-center justify-center text-red-500 gap-4">
              <ImageIcon size={64} strokeWidth={1} className="opacity-40" />
              <p className="text-[13px] font-bold max-w-xs text-center">{loadError}</p>
              <Button variant="outline" onClick={fetchMedia} className="h-10 px-6 text-[11px] font-black uppercase tracking-widest">
                Retry
              </Button>
            </div>
          ) : filteredMedia.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground gap-4 opacity-50">
              <ImageIcon size={64} strokeWidth={1} />
              <p className="text-[11px] font-black uppercase tracking-widest">No images found</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
              {filteredMedia.map((item) => (
                <div 
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Select ${item.file_name}`}
                  aria-pressed={selectedUrl === item.file_url}
                  onClick={() => setSelectedUrl(item.file_url)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedUrl(item.file_url);
                    }
                  }}
                  className={cn(
                    "group relative aspect-square rounded-xl border-2 overflow-hidden cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/40",
                    selectedUrl === item.file_url ? "border-blue-500 ring-4 ring-blue-500/20" : "border-white/5 hover:border-white/20"
                  )}
                >

                  <Image 
                    src={item.file_url} 
                    alt={item.file_name}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, 20vw"
                    className="object-contain p-3 bg-white/5"
                  />
                  
                  {/* Overlay */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button 
                      onClick={(e) => handleDelete(e, item)}
                      disabled={deletingId === item.id}
                      aria-label={`Delete ${item.file_name}`}
                      className={cn(
                        "p-2 rounded-lg text-white transition-all flex items-center gap-2",
                        confirmDeleteId === item.id 
                          ? "bg-amber-500 hover:bg-amber-600 px-3" 
                          : "bg-red-500 hover:bg-red-600"
                      )}
                    >
                      {deletingId === item.id ? (
                        <Loader2 size={18} className="animate-spin" />
                      ) : confirmDeleteId === item.id ? (
                        <>
                          <Trash2 size={18} />
                          <span className="text-[10px] font-black uppercase tracking-widest">Confirm?</span>
                        </>
                      ) : (
                        <Trash2 size={18} />
                      )}
                    </button>
                  </div>

                  {/* Selection Check */}
                  {selectedUrl === item.file_url && (
                    <div className="absolute top-2 right-2 bg-blue-500 text-white rounded-full p-1 shadow-lg">
                      <Check size={16} />
                    </div>
                  )}

                  {/* Name Tag */}
                  <div className="absolute bottom-0 inset-x-0 bg-black/70 p-1.5 backdrop-blur-sm">
                    <p className="text-[10px] font-bold text-white truncate px-1">{item.file_name}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-white/5 bg-muted/30 flex justify-end gap-4">
          <Button variant="ghost" onClick={onClose} className="h-11 px-6 text-[11px] font-black uppercase tracking-widest">Cancel</Button>
          <Button 
            onClick={() => {
              onSelect(selectedUrl);
              onClose();
            }} 
            disabled={!selectedUrl}
            className="h-11 px-10 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black uppercase tracking-widest shadow-lg shadow-blue-500/20"
          >
            Select Image
          </Button>
        </div>
      </div>
    </div>
    </ClientPortal>
  );
}
