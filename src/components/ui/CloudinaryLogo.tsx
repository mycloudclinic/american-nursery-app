'use client';

interface CloudinaryLogoProps {
  publicId?: string;
  alt: string;
  className?: string;
  fallbackText?: string;
  cloudName?: string;
}

/**
 * Logo component — serves the current Twinbrook Farms mark from /public.
 * The artwork is painted on a warm cream background (#f8ecdf); place it on
 * a surface tinted the same color so the rectangular edges blend invisibly.
 * Props are kept for backward compatibility with earlier Cloudinary callers.
 */
export function CloudinaryLogo({
  alt,
  className = "h-16 w-auto",
}: CloudinaryLogoProps) {
  return (
    <img
      // v7 — illustrated banner mark with the cream parchment background
      // chroma-keyed out (transparent PNG). The ?v= query string busts any
      // stale browser/SW cache from the earlier opaque version.
      src="/images/twinbrook-logo-v7.png?v=transparent-1"
      alt={alt}
      className={className}
      style={{ imageRendering: 'auto' }}
    />
  );
}
