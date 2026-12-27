'use client';

import { useEffect, useState, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

interface VendorSpotlightProps {
  vendorName: string;
  vendorImage: string;
  /** Full query string passed directly to /api/products? */
  vendorQuery: string;
  shopHref: string;
  shopLabel?: string;
}

/**
 * Brand/vendor spotlight — fixed promo card on the LEFT,
 * product cards scrolling horizontally to the RIGHT.
 * Exactly matches The Tack Shop "Tommy Hilfiger Equestrian" layout.
 */
export function VendorSpotlight({ vendorName, vendorImage, vendorQuery, shopHref, shopLabel }: VendorSpotlightProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/products?${vendorQuery}`)
      .then((r) => r.json())
      .then((data) => setProducts(data.products || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [vendorQuery]);

  const scroll = (dir: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'left' ? -300 : 300, behavior: 'smooth' });
  };

  if (loading || !products.length) return null;

  return (
    <section className="py-12">
      <div className="container mx-auto px-4 max-w-6xl">
        {/* Mobile: title above */}
        <h2 className="text-2xl font-barlow font-semibold tracking-tight mb-4 md:hidden">{vendorName}</h2>

        {/* Two-column layout: fixed brand card | scrolling products */}
        <div className="flex gap-4">
          {/* LEFT — Fixed brand promo card */}
          <Link
            href={shopHref}
            className="hidden md:block flex-shrink-0 w-[280px] lg:w-[320px] relative rounded-lg overflow-hidden group"
          >
            <div className="aspect-[3/4] relative">
              <img
                src={vendorImage}
                alt={vendorName}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6">
                <h2 className="text-2xl lg:text-3xl font-barlow font-semibold text-white leading-tight mb-3">
                  {vendorName}
                </h2>
                <span className="text-sm font-barlow font-medium uppercase tracking-[0.2em] text-yellow-300">
                  {shopLabel || 'Shop the Brand'}
                </span>
              </div>
            </div>
          </Link>

          {/* RIGHT — Scrollable product carousel */}
          <div className="relative flex-1 min-w-0 group">
            <div
              ref={scrollRef}
              className="flex gap-4 overflow-x-auto scroll-smooth pb-2 hide-scrollbar"
            >
              {products.map((p: any) => (
                <div key={p.id} className="flex-shrink-0 w-[200px] lg:w-[220px]">
                  <Link href={`/products/${p.slug}`} className="group/card block">
                    <div className="aspect-square rounded-lg overflow-hidden bg-muted mb-3">
                      {p.primaryImage ? (
                        <img
                          src={p.primaryImage}
                          alt={p.name}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">
                          No image
                        </div>
                      )}
                    </div>
                    <h3 className="text-base font-barlow font-medium leading-snug mb-1 group-hover/card:text-primary transition-colors line-clamp-2">
                      {p.name}
                    </h3>
                    <p className="text-sm font-medium">
                      ${parseFloat(p.retailPrice || p.price || 0).toFixed(2)}
                    </p>
                  </Link>
                </div>
              ))}
            </div>

            {/* Scroll arrows */}
            <Button
              variant="outline"
              size="icon"
              className="absolute left-0 top-1/3 -translate-y-1/2 z-10 h-9 w-9 rounded-full bg-white/90 shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={() => scroll('left')}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="absolute right-0 top-1/3 -translate-y-1/2 z-10 h-9 w-9 rounded-full bg-white/90 shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={() => scroll('right')}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
