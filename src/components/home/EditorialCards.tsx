'use client';

import { useRouter } from 'next/navigation';

interface EditorialCard {
  title: string;
  subtitle: string;
  image: string;
  href: string;
  cta: string;
}

const CARDS: EditorialCard[] = [
  {
    title: 'Around The Farm',
    subtitle: 'Family-owned and operated. Come visit us and see what makes Twinbrook Farms special.',
    image: '/images/editorial-tractor.png',
    href: '/about',
    cta: 'Learn More',
  },
  {
    title: 'Events & Photoshoots',
    subtitle: "Don't miss our special events and seasonal professional photoshoot opportunities.",
    image: '/images/editorial-events.png',
    href: '/about',
    cta: 'Learn More',
  },
];

/**
 * Two large side-by-side editorial cards — matches The Tack Shop's
 * "Ride in Style" / "Horse Essentials" section exactly.
 * Full-height images with large italic titles centered over the image.
 */
export function EditorialCards() {
  const router = useRouter();

  return (
    <section className="grid md:grid-cols-2">
      {CARDS.map((card) => (
        <button
          key={card.title}
          onClick={() => router.push(card.href)}
          className="group relative h-[70vh] min-h-[500px] overflow-hidden text-center focus-visible:ring-2 ring-primary"
        >
          <img
            src={card.image}
            alt={card.title}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-black/30 group-hover:bg-black/40 transition-colors" />

          {/* Centered content */}
          <div className="relative h-full flex flex-col items-center justify-center px-8">
            <h2 className="text-4xl md:text-5xl lg:text-6xl text-white font-barlow font-semibold uppercase tracking-[0.1em] mb-4">
              {card.title}
            </h2>
            <p className="text-white/80 text-base md:text-lg max-w-sm leading-relaxed mb-6 font-barlow font-medium tracking-wide">
              {card.subtitle}
            </p>
            <span className="inline-block text-sm font-semibold text-white border-b-2 border-white/60 pb-1 group-hover:border-white transition-colors">
              {card.cta}
            </span>
          </div>
        </button>
      ))}
    </section>
  );
}
