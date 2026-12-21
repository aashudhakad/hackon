'use client';

import { useEffect, useRef, useState } from 'react';
import { CategoryIcon } from './CategoryIcon';

interface ProductImageProps {
  src?: string;
  alt: string;
  category?: string;
  brand?: string;
  className?: string;
}

function isSafeImageSrc(value: string): boolean {
  return (
    value.startsWith('https://') ||
    value.startsWith('http://') ||
    (value.startsWith('/') && !value.startsWith('//'))
  );
}

/**
 * ProductImage component with scheme validation, shimmer loading skeleton,
 * and automatic fallback to a category icon when missing or broken.
 */
export function ProductImage({ src, alt, category = '', className = '' }: ProductImageProps) {
  const rawSrc = src?.trim() ?? '';
  const normalizedSrc = rawSrc && isSafeImageSrc(rawSrc) ? rawSrc : '';
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imageError, setImageError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setImageError(false);
    setIsLoaded(false);

    const img = imgRef.current;
    if (normalizedSrc && img?.complete) {
      if (img.naturalWidth > 0) {
        setIsLoaded(true);
      } else {
        setImageError(true);
      }
    }
  }, [normalizedSrc]);

  if (!normalizedSrc || imageError) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200/80 ${className}`}
        role="img"
        aria-label={alt}
      >
        <CategoryIcon category={category} className="h-1/2 w-1/2 text-slate-400" />
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      {!isLoaded && (
        <div
          className="absolute inset-0 animate-pulse bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100"
          aria-hidden="true"
        />
      )}
      <img
        ref={imgRef}
        src={normalizedSrc}
        alt={alt}
        className={`${className} transition-opacity duration-300 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
        onLoad={() => setIsLoaded(true)}
        onError={() => {
          setImageError(true);
          setIsLoaded(false);
        }}
        loading="lazy"
        decoding="async"
      />
    </div>
  );
}
