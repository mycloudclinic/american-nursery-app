'use client';

/**
 * Infinitely scrolling text marquee.
 */
export function TextMarquee({ text = 'Quality Plants, Beautiful Gardens' }: { text?: string }) {
  const repeats = Array.from({ length: 12 }, (_, i) => i);

  return (
    <section className="overflow-hidden border-y bg-card py-4 select-none">
      <div className="flex animate-marquee whitespace-nowrap">
        {repeats.map((i) => (
          <span key={i} className="mx-8 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            {text} &bull;
          </span>
        ))}
      </div>
    </section>
  );
}
