'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

type InstaItem = {
  id: string;
  caption?: string;
  type?: string;
  url: string;
  thumb?: string;
  permalink?: string;
  timestamp?: string;
};

interface InstagramMarqueeProps {
  className?: string;
  rowHeight?: number; // px
  gap?: number; // px
  speed?: number; // px/sec
}

/**
 * Full-width auto-scrolling, draggable gallery marquee.
 * - Autoplays like a filmstrip (infinite)
 * - Pauses on hover / pointer-down, resumes on mouseleave
 * - Drag to scrub (mouse / touch)
 */
export function InstagramMarquee({ className = '', rowHeight = 220, gap = 12, speed = 60 }: InstagramMarqueeProps) {
  const [items, setItems] = useState<InstaItem[]>([]);
  const [isPaused, setPaused] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const posRef = useRef(0);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const startPosRef = useRef(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/instagram', { cache: 'no-store' });
        const data = await res.json();
        if (!active) return;
        const fetched: InstaItem[] = (data?.items || []).filter((m: any) => !!m.url);
        setItems(fetched);
      } catch {
        setItems([]);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Duplicate to enable seamless loop
  const loopItems = useMemo(() => (items.length ? [...items, ...items] : []), [items]);

  // Autoplay loop
  useEffect(() => {
    if (!trackRef.current) return;
    const track = trackRef.current;
    let last = performance.now();

    const loop = (t: number) => {
      if (!trackRef.current) return;
      const dt = (t - last) / 1000; // seconds
      last = t;

      if (!isPaused && !isDraggingRef.current) {
        const delta = speed * dt; // px
        posRef.current -= delta;
      }

      // Apply transform
      const totalWidth = track.scrollWidth / 2; // one set width
      if (totalWidth > 0) {
        // Wrap position to create infinite loop
        if (Math.abs(posRef.current) > totalWidth) {
          posRef.current += posRef.current > 0 ? -totalWidth : totalWidth;
        }
      }
      track.style.transform = `translateX(${posRef.current}px)`;
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPaused, speed, loopItems.length]);

  // Drag / Pointer events
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const onPointerDown = (e: PointerEvent) => {
      isDraggingRef.current = true;
      dragStartXRef.current = e.clientX;
      startPosRef.current = posRef.current;
      setPaused(true);
      el.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      const dx = e.clientX - dragStartXRef.current;
      posRef.current = startPosRef.current + dx;
      el.style.transform = `translateX(${posRef.current}px)`;
    };
    const endDrag = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setPaused(false);
      el.releasePointerCapture(e.pointerId);
    };
    const onWheel = (e: WheelEvent) => {
      // Allow wheel scroll to scrub horizontally
      posRef.current -= e.deltaY * 0.6;
      el.style.transform = `translateX(${posRef.current}px)`;
    };

    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endDrag);
    el.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      el.removeEventListener('wheel', onWheel);
    };
  }, []);

  return (
    <section className={`w-full overflow-hidden ${className}`} aria-label="Instagram Gallery">
      <div
        className="relative group"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div
          ref={trackRef}
          className="flex items-center"
          style={{ gap: `${gap}px`, willChange: 'transform' }}
        >
          {loopItems.map((m, idx) => (
            <Link
              key={`${m.id}-${idx}`}
              href={m.permalink || '#'}
              target="_blank"
              className="relative rounded-lg overflow-hidden block flex-shrink-0"
              style={{ height: `${rowHeight}px`, width: `${Math.round(rowHeight * 0.75)}px` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m.url}
                alt={m.caption || 'Instagram media'}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}


