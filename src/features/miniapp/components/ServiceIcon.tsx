import React from 'react';
import Image from 'next/image';

interface ServiceIconProps {
  icon: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  theme?: 'dark' | 'light';
}

export const ServiceIcon: React.FC<ServiceIconProps> = ({ 
  icon, 
  name = '', 
  size = 'md', 
  className = '',
  theme = 'dark'
}) => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  
  // Resolve the icon source
  let src = icon;
  const isStoragePath = icon && !icon.startsWith('http') && !icon.startsWith('/') && (icon.includes('/') || icon.includes('.'));
  
  if (isStoragePath && supabaseUrl) {
    // If it's a storage path like 'library/image.png', convert to full Supabase URL
    src = `${supabaseUrl}/storage/v1/object/public/media/${icon}`;
  }

  const isUrl = src && (src.startsWith('http') || src.startsWith('/') || src.includes('.'));
  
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

  return (
    <div className={containerClasses}>
      {icon}
    </div>
  );
};
