'use client';

import { useSession } from 'next-auth/react';
import { AppLayout } from '@/components/layout/AppLayout';
import { HeroSection } from '@/components/home/HeroSection';
import { CategoryGrid } from '@/components/home/CategoryGrid';
import { ProductCarousel } from '@/components/home/ProductCarousel';
import { EditorialCards } from '@/components/home/EditorialCards';
import { VendorSpotlight } from '@/components/home/VendorSpotlight';
import { TrustStrip } from '@/components/home/TrustStrip';
import { AboutBlurb } from '@/components/home/AboutBlurb';
import { TextMarquee } from '@/components/home/TextMarquee';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowRight, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';

/**
 * Twinbrook Farms Homepage
 *
 * Exact section order from The Tack Shop Singapore:
 * 1. Hero banner
 * 2. Shop by Category — horizontal slider
 * 3. New In — product carousel
 * 4. Two editorial cards (full-height)
 * 5. Vendor spotlight 1 — brand card + product carousel
 * 6. Vendor spotlight 2 — brand card + product carousel
 * 7. About blurb
 * 8. Trust strip
 * 9. Text marquee
 * 10. Wholesale CTA
 */
export default function HomePage() {
  const { data: session } = useSession();
  const router = useRouter();

  const isWholesaleUser =
    session?.user?.role === 'WHOLESALE_CUSTOMER' &&
    session?.user?.wholesaleStatus === 'APPROVED';

  return (
    <AppLayout>
      {/* 1. Hero banner */}
      <HeroSection isWholesaleUser={isWholesaleUser} />

      {/* 2. Shop by Category — horizontal slider */}
      <CategoryGrid />

      {/* 3. New Arrivals — product carousel */}
      <ProductCarousel
        title="New Arrivals"
        subtitle="Fresh stock in our yard"
        query="sortBy=createdAt&sortOrder=desc&limit=12"
        viewAllHref="/products?sortBy=createdAt&sortOrder=desc"
      />

      {/* 4. Editorial cards — full viewport height, side by side */}
      <EditorialCards />

      {/* 5. Vendor spotlight 1 — Spring Collection */}
      <VendorSpotlight
        vendorName="SPRING COLLECTION"
        vendorImage="https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=600&h=800&fit=crop"
        vendorQuery="category=Shrubs&limit=12"
        shopHref="/products?category=Shrubs"
        shopLabel="Shop Spring Flowers"
      />

      {/* 6. Vendor spotlight 2 — Japanese Collection */}
      <VendorSpotlight
        vendorName="JAPANESE COLLECTION"
        vendorImage="/images/categories/japanese-maples.png"
        vendorQuery="category=Japanese Maples&limit=12"
        shopHref="/products?category=Japanese Maples"
        shopLabel="Shop Japanese"
      />

      {/* 7. About blurb */}
      <AboutBlurb />

      {/* 8. Trust strip */}
      <TrustStrip />

      {/* 9. Text marquee */}
      <TextMarquee text="Quality Plants, Beautiful Gardens" />

      {/* 10. Wholesale CTA — session-gated.
              Re-tinted from blue → warm cream band with evergreen accents so
              it harmonizes with the new page palette instead of clashing as
              a cool blue on warm cream. */}
      {!isWholesaleUser && session?.user && (
        <section
          className="border-y"
          style={{
            // Slightly deeper cream than the page so the band reads as a
            // distinct "promotional shelf" without breaking the warm palette.
            backgroundColor: '#f1e3c8',
            borderColor: 'rgba(74, 53, 32, 0.12)',
          }}
        >
          <div className="container mx-auto px-4 py-16 max-w-4xl text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <Users className="h-8 w-8 text-primary" />
            </div>
            <h2 className="text-3xl font-bold tracking-tight mb-4">Save with Wholesale Pricing</h2>
            <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
              Landscaper, contractor, or nursery? Apply for wholesale pricing and
              enjoy significant savings on bulk orders.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button size="lg" onClick={() => router.push('/wholesale/apply')}>
                Apply for Wholesale
                <ArrowRight className="h-5 w-5 ml-2" />
              </Button>
              <Button variant="outline" size="lg">Learn More</Button>
            </div>
            <div className="grid grid-cols-3 gap-8 mt-12 max-w-2xl mx-auto">
              <div className="text-center">
                <div className="text-2xl font-bold text-primary mb-1">15-30%</div>
                <div className="text-sm text-muted-foreground">Savings</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-primary mb-1">Net 30</div>
                <div className="text-sm text-muted-foreground">Payment Terms</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-primary mb-1">24/7</div>
                <div className="text-sm text-muted-foreground">Support</div>
              </div>
            </div>
          </div>
        </section>
      )}
    </AppLayout>
  );
}
