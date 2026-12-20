import { useState } from 'react';
import { CarFront } from 'lucide-react';
import { cn } from '../lib/utils.ts';

interface VehicleImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function VehicleImage({ src, alt, className, loading = 'lazy' }: VehicleImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#181822] via-[#101016] to-[#0B0B0F] text-zinc-500 p-6 text-center',
          className,
        )}
      >
        <CarFront className="h-8 w-8 text-zinc-600" aria-hidden="true" />
        <span className="text-xs text-zinc-400 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('object-cover object-center', className)}
    />
  );
}
