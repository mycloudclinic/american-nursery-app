'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';

/**
 * Centered about-us text block.
 */
export function AboutBlurb() {
  const router = useRouter();

  return (
    <section className="container mx-auto px-4 py-20 max-w-3xl text-center">
      <p className="text-3xl md:text-4xl font-barlow font-semibold tracking-tight leading-snug text-[#2a3e1f]">
        At{' '}
        <span className="text-[#7fb069]">Twinbrook Farms</span>{' '}
        we treat you like family.
        <br />
        Let&apos;s grow something beautiful together!
      </p>
      <p className="mt-4 text-muted-foreground text-lg md:text-xl font-barlow font-medium">
        Family-owned nursery serving landscapers, contractors, and homeowners
        with the highest quality nursery stock curated from the best growers in America.
      </p>
      <Button variant="link" className="mt-6 text-base" onClick={() => router.push('/about')}>
        More About Us
        <ArrowRight className="h-4 w-4 ml-1" />
      </Button>
    </section>
  );
}
