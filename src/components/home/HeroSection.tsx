'use client';

import Link from 'next/link';

interface HeroSectionProps {
  isWholesaleUser?: boolean;
}

/**
 * Full-width hero banner with lifestyle photo background.
 * Text centered in lower portion, matching Tack Shop layout.
 */
export function HeroSection({ isWholesaleUser }: HeroSectionProps) {
  return (
    <Link href="/products" className="block">
      <section className="relative w-full h-[50vh] md:h-[65vh] lg:h-[75vh] overflow-hidden">
        <img
          src="/images/hero-flowers.png"
          alt="Colorful snapdragons in bloom at Twinbrook Farms"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />

        {/* Text in lower-center */}
        <div className="absolute inset-0 flex flex-col items-center justify-end pb-[12%] md:pb-[10%] px-4 text-center">
          <p className="text-xs md:text-sm font-barlow font-medium tracking-[0.2em] text-white/70 mb-4 uppercase">
            Annuals &nbsp;|&nbsp; Perennials
          </p>
          <h1 className="text-5xl md:text-7xl lg:text-8xl text-white font-barlow font-semibold uppercase tracking-[0.1em]">
            Spring Arrivals
          </h1>
        </div>
      </section>
    </Link>
  );
}
