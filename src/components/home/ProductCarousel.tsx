'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

interface ProductCarouselProps {
  title: string;
  subtitle?: string;
  query: string;
  viewAllHref: string;
}

/**
 * Horizontal scrolling product carousel with large images.
 * Matches The Tack Shop "New In" style: tall image, name, price. Clean and editorial.
 */
export function ProductCarousel({ title, subtitle, query, viewAllHref }: ProductCarouselProps) {
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    fetch(`/api/products?${query}`)
      .then((r) => r.json())
      .then((data) => setProducts(data.products || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [query]);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 0);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  };

  useEffect(() => { checkScroll(); }, [products]);

  const scroll = (dir: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'left' ? -(el.clientWidth * 0.6) : el.clientWidth * 0.6, behavior: 'smooth' });
    setTimeout(checkScroll, 400);
  };

  if (loading) {
    return (
      <section className="py-16 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mx-auto" />
      </section>
    );
  }

  if (!products.length) return null;

  return (
    <section className="py-16">
      {/* Header */}
      <div className="container mx-auto px-4 max-w-6xl flex items-end justify-between mb-8">
        <div>
          <h2 className="text-3xl tracking-tight uppercase text-[#2a3e1f]" style={{ fontFamily: '"Vast Shadow", Georgia, serif' }}>{title}</h2>
          {subtitle && <p className="text-muted-foreground mt-2 text-base font-barlow font-medium tracking-wide">{subtitle}</p>}
        </div>
        <Button variant="ghost" className="hidden sm:flex" onClick={() => router.push(viewAllHref)}>
          View All
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>

      {/* Scrollable product row */}
      <div className="relative group">
        {canScrollLeft && (
          <Button
            variant="outline" size="icon"
            className="absolute left-2 md:left-4 top-1/3 -translate-y-1/2 z-10 h-10 w-10 rounded-full bg-white/90 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={() => scroll('left')}
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
        )}

        <div
          ref={scrollRef}
          onScroll={checkScroll}
          className="flex gap-5 overflow-x-auto scroll-smooth px-4 md:px-8 pb-2 hide-scrollbar"
          style={{ scrollSnapType: 'x mandatory' }}
        >
          {products.map((p: any) => (
            <div
              key={p.id}
              className="flex-shrink-0 w-[220px] md:w-[250px] lg:w-[270px]"
              style={{ scrollSnapAlign: 'start' }}
            >
              <Link href={`/products/${p.slug}`} className="group/card block">
                {/* Tall product image */}
                <div className="aspect-[3/4] rounded-lg overflow-hidden bg-muted mb-3">
                  {p.primaryImage ? (
                    <img
                      src={p.primaryImage}
                      alt={p.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
                      <svg className="h-16 w-16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                </div>
                {/* Product name + price */}
                <h3 className="text-base font-barlow font-medium leading-snug mb-1 group-hover/card:text-primary transition-colors line-clamp-2">
                  {p.name}
                </h3>
                <p className="text-sm font-semibold">
                  ${parseFloat(p.retailPrice || p.price || 0).toFixed(2)}
                </p>
              </Link>
            </div>
          ))}
        </div>

        {canScrollRight && (
          <Button
            variant="outline" size="icon"
            className="absolute right-2 md:right-4 top-1/3 -translate-y-1/2 z-10 h-10 w-10 rounded-full bg-white/90 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={() => scroll('right')}
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        )}
      </div>

      {/* "Shop New Arrivals" button — always visible, centered */}
      <div className="mt-8 text-center">
        <Button variant="outline" onClick={() => router.push(viewAllHref)}>
          Shop {title === 'New In' ? 'New Arrivals' : title}
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>
    </section>
  );
}
