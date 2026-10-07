'use client';

import { useState } from 'react';
import { Image as ImageIcon, RefreshCw } from 'lucide-react';
import MediaLibraryModal from './MediaLibraryModal';
import { cn } from '@/lib/shared/utils';
import Image from 'next/image';

interface ImagePickerProps {
  value?: string;
  onChange: (url: string) => void;
  label?: string;
  className?: string;
}

export default function ImagePicker({ value, onChange, label, className }: ImagePickerProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className={cn("space-y-2.5", className)}>
      {label && (
        <label className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1">
          {label}
        </label>
      )}
      
      <button 
        type="button"
        onClick={() => setIsModalOpen(true)}
        aria-label={label ? `${label} — change image` : value ? 'Change image' : 'Pick image'}
        className={cn(
          "relative group cursor-pointer overflow-hidden rounded-lg border border-white/5 bg-muted/30 transition-all hover:border-blue-500/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/40",
          !value ? "aspect-square w-28 flex flex-col items-center justify-center gap-2" : "w-full aspect-video"
        )}
      >
        {value ? (
          <>
            <Image 
              src={value} 
              alt="Selected" 
              fill
              className="object-contain p-2.5"
            />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <div className="flex items-center gap-2.5 bg-background/80 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 shadow-xl scale-90 group-hover:scale-100 transition-transform">
                <RefreshCw size={16} className="text-blue-500" />
                <span className="text-[11px] font-black uppercase tracking-tight">Change Image</span>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="p-3 rounded-full bg-blue-500/10 text-blue-500 group-hover:bg-blue-500/20 transition-colors">
              <ImageIcon size={24} />
            </div>
            <span className="text-[11px] font-black uppercase tracking-tight text-muted-foreground group-hover:text-blue-500 transition-colors">
              Pick Image
            </span>
          </>
        )}
      </button>

      <MediaLibraryModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSelect={onChange}
        currentValue={value}
      />
    </div>
  );
}
