import React from 'react';
import Image from 'next/image';

import { getServiceIcon } from '@/lib/shared/icons';

interface ServiceIconProps {
  icon?: string;
  service?: any;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  theme?: 'dark' | 'light' | 'transparent';
  version?: string | number;
}

export const ServiceIcon: React.FC<ServiceIconProps> = ({ 
  icon, 
  service,
  name = '', 
  size = 'md', 
  className = '',
  theme = 'dark',
  version
}) => {
  // Resolve the icon source
  let rawIcon = icon;
  if (!rawIcon && service) {
    rawIcon = getServiceIcon(service);
  }
  
  let src = rawIcon || '';
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  
  // Robust check for storage paths or URLs
  const isRelativeStoragePath = src && !src.startsWith('http') && !src.startsWith('/') && (src.includes('/') || src.includes('.'));
  
  if (isRelativeStoragePath && supabaseUrl) {
    src = `${supabaseUrl}/storage/v1/object/public/media/${src}${version ? `?v=${version}` : ''}`;
  }

  // Improved URL detection: starts with http, starts with /, or looks like a storage path
  const isUrl = src && (
    src.startsWith('http') || 
    src.startsWith('/') || 
    src.includes('/storage/') ||
    (/\.(jpg|jpeg|png|webp|avif|gif|svg)$/i).test(src)
  );
  
  const sizeClasses = {
    'xs': 'w-4 h-4 text-[10px]',
    'sm': 'w-6 h-6 text-xs',
    'md': 'w-8 h-8 text-sm',
    'lg': 'w-10 h-10 text-xl',
    'xl': 'w-14 h-14 text-2xl',
  };

  const roundedClasses = {
    'xs': 'rounded-md',
    'sm': 'rounded-lg',
    'md': 'rounded-xl',
    'lg': 'rounded-2xl',
    'xl': 'rounded-[1.5rem]',
  };

  const containerClasses = `flex-shrink-0 flex items-center justify-center transition-all duration-300 ${sizeClasses[size]} ${roundedClasses[size]} ${
    theme === 'transparent' ? 'bg-transparent' : 
    theme === 'dark' ? 'bg-white/5' : 'bg-gray-100'
  } ${className}`;

  if (isUrl) {
    return (
      <div className={containerClasses}>
        <div className="relative w-full h-full p-1">
          <Image
            src={src}
            alt={name}
            fill
            className="object-contain"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            unoptimized={src.endsWith('.svg')}
          />
        </div>
      </div>
    );
  }

  const fallbackText = (service?.name || name || '').trim().charAt(0).toUpperCase();

  return (
    <div className={containerClasses}>
      {rawIcon || fallbackText}
    </div>
  );
};
