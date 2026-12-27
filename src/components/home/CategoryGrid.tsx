'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  productCount?: number;
}

// Fallback lifestyle images per category name
const CATEGORY_IMAGES: Record<string, string> = {
  Trees: '/images/categories/trees.png',
  Shrubs: 'https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=500&h=600&fit=crop',
  Perennials: '/images/categories/perennials.png',
  Evergreens: '/images/categories/evergreens.png',
  'Japanese Maples': '/images/categories/japanese-maples.png',
  Annuals: '/images/categories/annuals.png',
  Vegetables: 'https://images.unsplash.com/photo-1592921870789-04563d55041c?w=500&h=600&fit=crop',
  Herbs: 'https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?w=500&h=600&fit=crop',
};
const DEFAULT_IMG = 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=500&h=600&fit=crop';

/**
 * Horizontal scrolling category slider — matches The Tack Shop "Shop by Category".
 * Drag-to-scroll + arrow buttons, image cards with name overlay.
 */
export function CategoryGrid() {
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    fetch('/api/categories?includeProductCount=true&level=top')
      .then((r) => r.json())
      .then((data) => setCategories(data.categories || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 0);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  };

  useEffect(() => { checkScroll(); }, [categories]);

  const scroll = (dir: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const amount = el.clientWidth * 0.7;
    el.scrollBy({ left: dir === 'left' ? -amount : amount, behavior: 'smooth' });
    setTimeout(checkScroll, 400);
  };

  if (loading) {
    return (
      <section className="py-16 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mx-auto" />
      </section>
    );
  }

  if (!categories.length) return null;

  return (
    <section className="py-16">
      <div className="container mx-auto px-4 max-w-6xl">
        <h2 className="text-3xl tracking-tight text-center mb-10 uppercase text-[#2a3e1f]" style={{ fontFamily: '"Vast Shadow", Georgia, serif' }}>Shop by Category</h2>
      </div>

      {/* Slider container */}
      <div className="relative group">
        {/* Left arrow */}
        {canScrollLeft && (
          <Button
            variant="outline"
            size="icon"
            className="absolute left-2 md:left-4 top-1/2 -translate-y-1/2 z-10 h-10 w-10 rounded-full bg-white/90 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={() => scroll('left')}
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
        )}

        {/* Scrollable track */}
        <div
          ref={scrollRef}
          onScroll={checkScroll}
          className="flex gap-4 overflow-x-auto scroll-smooth px-4 md:px-8 pb-2 hide-scrollbar"
          style={{ scrollSnapType: 'x mandatory' }}
        >
          {categories.map((cat) => {
            const img = cat.image || CATEGORY_IMAGES[cat.name] || DEFAULT_IMG;
            return (
              <button
                key={cat.id}
                onClick={() => router.push(`/products?category=${encodeURIComponent(cat.slug)}`)}
                className="flex-shrink-0 w-[160px] md:w-[200px] group/card relative rounded-xl overflow-hidden focus-visible:ring-2 ring-primary"
                style={{ scrollSnapAlign: 'start' }}
              >
                <div className="aspect-[3/4] relative">
                  <img
                    src={img}
                    alt={cat.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-3 text-left">
                    <h3 className="text-white font-semibold text-sm">{cat.name}</h3>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right arrow */}
        {canScrollRight && (
          <Button
            variant="outline"
            size="icon"
            className="absolute right-2 md:right-4 top-1/2 -translate-y-1/2 z-10 h-10 w-10 rounded-full bg-white/90 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={() => scroll('right')}
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        )}
      </div>

      {/* "Show more" link */}
      <div className="text-center mt-6">
        <Button variant="link" className="text-sm" onClick={() => router.push('/products')}>
          Show more
        </Button>
      </div>
    </section>
  );
}
