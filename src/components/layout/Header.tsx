"use client";

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Search, ShoppingBag, Menu, Heart, LogOut, User, X } from 'lucide-react';
import { isStaffRole } from '@/lib/auth/rbac';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useCartItemCount } from '@/components/cart/CartContext';
import { CartDrawer } from '@/components/cart/CartDrawer';
import Link from 'next/link';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { CloudinaryLogo } from '@/components/ui/CloudinaryLogo';

const NAV_ITEMS = [
  { key: 'New In', href: '/products?sortBy=createdAt&sortOrder=desc' },
  { key: 'Trees', href: '/products?category=Trees', mega: 'TREES' },
  { key: 'Shrubs', href: '/products?category=Shrubs', mega: 'SHRUBS' },
  { key: 'Perennials', href: '/products?category=Perennials', mega: 'PERENNIALS' },
  { key: 'On Sale', href: '/products?onSale=true', highlight: true },
  { key: 'Plant Care', href: '/inventory/care' },
  { key: 'AI Plant ID', href: '/plant-recognition' },
];

/* Spring easing — slight overshoot for natural feel */
const SPRING_EASE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

/* ──────────────────────────────────────────────────────────────────────
 * Logo-blending palette
 * The Twinbrook Farms mark sits on a warm cream parchment background.
 * We sampled the corner pixels of the logo PNG (averaged ~rgb(248,236,223))
 * and use that exact tone for every header surface so the rectangular
 * edges of the logo image disappear seamlessly into the bar.
 * ────────────────────────────────────────────────────────────────────── */
const LOGO_CREAM = '#f8ecdf';        // base header cream — matches logo pixel-for-pixel
const LOGO_CREAM_GLASS = 'rgba(248, 236, 223, 0.85)'; // scrolled glassmorphism tint
const LOGO_CREAM_BORDER = 'rgba(74, 53, 32, 0.12)';   // soft cocoa hairline that reads on cream

/* ──────────────────────────────────────────────────────────────────────
 * Brand evergreen — the SAME forest-green that the design system already
 * uses as `--primary` (HSL 145 24% 25% → #344C3D). This is the green that
 * lives on the Add-to-Cart button, the size selector pill, and other
 * primary affordances, so reusing it here keeps the page in ONE green
 * voice instead of competing tones.
 *
 *   base   #344C3D  contrast on cream ~7.5:1  (WCAG AAA)
 *   hover  #1f3329  contrast on cream ~10:1   (WCAG AAA)
 *   muted  #344C3D @ 70% — for column titles & secondary labels
 *
 * Inlined into Tailwind arbitrary values throughout the header so a
 * single search-and-replace can retune them. We deliberately don't use
 * `text-primary` here because the tailwind config's `hsl(var(--primary))`
 * format doesn't support `/<alpha>` opacity modifiers, and we need the
 * /70 muted variant for column titles.
 * ────────────────────────────────────────────────────────────────────── */

export function Header() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [openMega, setOpenMega] = useState<string | null>(null);
  const [treesDeciduous, setTreesDeciduous] = useState<string[]>([]);
  const [treesEvergreen, setTreesEvergreen] = useState<string[]>([]);
  const [treesJapanese, setTreesJapanese] = useState<string[]>([]);
  const [floweringTrees, setFloweringTrees] = useState<string[]>([]);
  const [treesOrnamental, setTreesOrnamental] = useState<string[]>([]);
  // Multi-column groups for SHRUBS and PERENNIALS — keys match the API
  // column titles (e.g. 'Boxwood', 'Hydrangeas', 'Annuals', etc.). Each value
  // is an array of cleaned product names served as that column's links.
  const [shrubGroups, setShrubGroups] = useState<Record<string, string[]>>({});
  const [perennialGroups, setPerennialGroups] = useState<Record<string, string[]>>({});
  const [headerVisible, setHeaderVisible] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const lastScrollY = useRef(0);
  const { data: session } = useSession();
  const router = useRouter();
  const cartCount = useCartItemCount();

  const displayName = session?.user?.name || 'Guest';
  const userRole = session?.user?.role;
  const isLoggedIn = !!session?.user;
  const hasStaffAccess = userRole ? isStaffRole(userRole) : false;

  // Hide on scroll down, show on scroll up; track scrolled state for glassmorphism
  const handleScroll = useCallback(() => {
    const y = window.scrollY;
    setScrolled(y > 10);
    if (y < 50) setHeaderVisible(true);
    else if (y > lastScrollY.current && y > 100) {
      setHeaderVisible(false);
      setOpenMega(null);
      setSearchOpen(false);
    } else if (y < lastScrollY.current) {
      setHeaderVisible(true);
    }
    lastScrollY.current = y;
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  const handleSearch = () => {
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
      setSearchOpen(false);
    }
  };

  const handleNav = (e: React.MouseEvent, href: string) => {
    e.preventDefault();
    setOpenMega(null);
    window.location.href = href;
  };

  // Lazy-load mega-menu data
  useEffect(() => {
    if (!openMega) return;
    const load = async (section: string) => {
      try {
        const res = await fetch(`/api/mega-menu?section=${encodeURIComponent(section)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (section === 'TREES') {
          setTreesDeciduous(data.groups?.Deciduous || []);
          setTreesEvergreen(data.groups?.Evergreen || []);
          setTreesJapanese(data.groups?.['Japanese Maples'] || []);
          setFloweringTrees(data.groups?.['Flowering Trees'] || []);
          setTreesOrnamental(data.groups?.Ornamental || []);
        }
        else if (section === 'SHRUBS') setShrubGroups(data.groups || {});
        else if (section === 'PERENNIALS') setPerennialGroups(data.groups || {});
      } catch {}
    };
    if (openMega === 'TREES' && !treesDeciduous.length) load('TREES');
    if (openMega === 'SHRUBS' && Object.keys(shrubGroups).length === 0) load('SHRUBS');
    if (openMega === 'PERENNIALS' && Object.keys(perennialGroups).length === 0) load('PERENNIALS');
  }, [openMega]);

  return (
    <header
      className={`
        sticky top-0 z-50 w-full transition-all duration-500
        ${headerVisible ? 'translate-y-0' : '-translate-y-full'}
        ${scrolled ? 'backdrop-blur-xl shadow-sm' : ''}
      `}
      style={{
        transitionTimingFunction: SPRING_EASE,
        // Tint the entire header in the logo's cream so the artwork's rectangular
        // background blends invisibly. When scrolled, drop to a translucent
        // version so content beneath shows through the glassmorphism.
        backgroundColor: scrolled ? LOGO_CREAM_GLASS : LOGO_CREAM,
      }}
    >
      {/* Top promo bar — sage strip still pops nicely on cream */}
      <div className="w-full bg-secondary text-secondary-foreground text-[11px] font-barlow font-semibold uppercase tracking-[0.2em] py-2.5 text-center">
        Free Local Delivery for Orders Over $500
      </div>

      {/* Main header bar — soft cocoa hairline reads softer than default border on cream */}
      <div className="border-b" style={{ borderColor: LOGO_CREAM_BORDER }}>
        <div className="container mx-auto px-4 max-w-6xl">

          {/* ===== MOBILE — CSS Grid 1fr auto 1fr for bulletproof centering ===== */}
          {/* Bumped row height to h-20 so the larger transparent logo can breathe */}
          <div className="md:hidden grid grid-cols-[1fr_auto_1fr] items-center h-20">
            {/* Left: Hamburger */}
            <div className="flex items-center justify-start">
              <SidebarMenu
                hasStaffAccess={hasStaffAccess}
                userRole={userRole}
                isLoggedIn={isLoggedIn}
                displayName={displayName}
              />
            </div>

            {/* Center: Logo — transparent PNG, sized for visual prominence */}
            <Link href="/" className="flex items-center justify-center">
              <CloudinaryLogo
                publicId="logos/twinbrook-farms-logo"
                alt="Twinbrook Farms"
                className="h-16 w-auto max-w-[220px] object-contain"
                fallbackText="TWINBROOK FARMS"
                cloudName={process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "dparexs3h"}
              />
            </Link>

            {/* Right: Cart — 44px min touch target per Apple HIG */}
            <div className="flex items-center justify-end">
              <CartDrawer>
                <button
                  className="relative min-h-[44px] min-w-[44px] flex items-center justify-center"
                  aria-label="Cart"
                >
                  <ShoppingBag className="h-5 w-5" />
                  {cartCount > 0 && (
                    <span className="absolute top-1 -right-0.5 bg-foreground text-background text-[10px] font-bold rounded-full h-4 min-w-4 flex items-center justify-center px-1">
                      {cartCount}
                    </span>
                  )}
                </button>
              </CartDrawer>
            </div>
          </div>

          {/* ===== DESKTOP — CSS Grid 1fr auto 1fr for bulletproof centering ===== */}
          {/* Row height bumped from h-24 → h-36 to host the larger 144px logo */}
          <div className="hidden md:grid grid-cols-[1fr_auto_1fr] items-center h-36">
            {/* Left: Hamburger + Search */}
            <div className="flex items-center gap-5">
              <SidebarMenu
                hasStaffAccess={hasStaffAccess}
                userRole={userRole}
                isLoggedIn={isLoggedIn}
                displayName={displayName}
              />
              <button
                onClick={() => setSearchOpen(!searchOpen)}
                className="flex items-center gap-2 text-[13px] font-barlow font-medium uppercase tracking-[0.15em] text-[#344C3D] hover:text-[#1f3329] transition-colors"
              >
                <Search className="h-[18px] w-[18px]" />
                <span>Search</span>
              </button>
            </div>

            {/* Center: Logo — large transparent banner mark, perfectly centered */}
            <Link href="/" className="flex items-center justify-center">
              <CloudinaryLogo
                publicId="logos/twinbrook-farms-logo"
                alt="Twinbrook Farms"
                className="h-32 w-auto"
                fallbackText="TWINBROOK FARMS"
                cloudName={process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "dparexs3h"}
              />
            </Link>

            {/* Right: Utility icons */}
            <div className="flex items-center justify-end gap-6">
              <Link
                href="/favorites"
                aria-label="Wishlist"
                className="text-[#344C3D] hover:text-[#1f3329] transition-colors"
              >
                <Heart className="h-[20px] w-[20px]" />
              </Link>
              <Link
                href={isLoggedIn ? '/profile' : '/auth/signin'}
                aria-label="Account"
                className="text-[#344C3D] hover:text-[#1f3329] transition-colors"
              >
                <User className="h-[20px] w-[20px]" />
              </Link>
              <CartDrawer>
                <button
                  className="relative text-[#344C3D] hover:text-[#1f3329] transition-colors"
                  aria-label="Cart"
                >
                  <ShoppingBag className="h-[20px] w-[20px]" />
                  <span className="absolute -top-1.5 -right-2.5 text-[11px] font-barlow font-semibold text-[#344C3D]">
                    {cartCount}
                  </span>
                </button>
              </CartDrawer>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop search overlay — glassmorphism backdrop tinted to logo cream */}
      {searchOpen && (
        <div
          className="absolute inset-x-0 top-full backdrop-blur-lg border-b shadow-lg z-50"
          style={{
            backgroundColor: 'rgba(248, 236, 223, 0.95)',
            borderColor: LOGO_CREAM_BORDER,
          }}
        >
          <div className="container mx-auto px-4 py-4 max-w-2xl flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="Search plants, trees, shrubs..."
                className="pl-10"
              />
            </div>
            <Button variant="ghost" size="icon" onClick={() => setSearchOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Category nav — desktop only; cream-on-cream with cocoa hairline */}
      <div
        className="hidden md:block border-b relative"
        style={{ borderColor: LOGO_CREAM_BORDER }}
        onMouseLeave={() => setOpenMega(null)}
      >
        <nav className="container mx-auto px-4 max-w-6xl flex items-center justify-center gap-10">
          {NAV_ITEMS.map((item) => (
            <div key={item.key} onMouseEnter={() => item.mega ? setOpenMega(item.mega) : setOpenMega(null)}>
              <Link
                href={item.href}
                className={`py-3.5 inline-block text-[13px] font-barlow font-semibold uppercase tracking-[0.15em] transition-colors ${
                  item.highlight
                    ? 'text-destructive hover:text-destructive/80'
                    : 'text-[#344C3D] hover:text-[#1f3329]'
                }`}
              >
                {item.key}
              </Link>
            </div>
          ))}
        </nav>

        {/* Mega-menu dropdown — same cream so it reads as one continuous surface */}
        {openMega && (
          <div
            className="absolute left-0 right-0 top-full border-b shadow-lg z-40"
            style={{
              backgroundColor: LOGO_CREAM,
              borderColor: LOGO_CREAM_BORDER,
            }}
          >
            {/* Grid columns adapt to the section so SHRUBS (4) and TREES/PERENNIALS (5)
                each fill their row cleanly without empty slots. */}
            <div
              className={`container mx-auto px-6 py-8 max-w-6xl grid gap-8 ${
                openMega === 'SHRUBS' ? 'grid-cols-4' : 'grid-cols-5'
              }`}
              onMouseEnter={() => setOpenMega(openMega)}
            >
              {openMega === 'TREES' && (
                <>
                  <TagCol title="Deciduous" items={treesDeciduous} tag="deciduous" onNav={handleNav} />
                  <TagCol title="Evergreen" items={treesEvergreen} tag="evergreen" onNav={handleNav} />
                  <TagCol title="Japanese Maples" items={treesJapanese} tag="japanese" onNav={handleNav} />
                  <TagCol title="Flowering Trees" items={floweringTrees} tag="flowering" onNav={handleNav} />
                  <TagCol title="Ornamental" items={treesOrnamental} tag="ornamental" onNav={handleNav} />
                </>
              )}
              {/* SHRUBS — 4 columns of real top-level categories.
                  Each column lists actual product names; clicking jumps to a
                  filtered product search inside that category. */}
              {openMega === 'SHRUBS' && (
                <>
                  <CategoryCol title="Shrubs"     categoryName="Shrubs"     items={shrubGroups['Shrubs'] || []}     onNav={handleNav} />
                  <CategoryCol title="Boxwood"    categoryName="Boxwood"    items={shrubGroups['Boxwood'] || []}    onNav={handleNav} />
                  <CategoryCol title="Hydrangeas" categoryName="Hydrangeas" items={shrubGroups['Hydrangeas'] || []} onNav={handleNav} />
                  <CategoryCol title="Roses"      categoryName="Roses"      items={shrubGroups['Roses'] || []}      onNav={handleNav} />
                </>
              )}
              {/* PERENNIALS — 5 columns spanning the perennial-adjacent palette. */}
              {openMega === 'PERENNIALS' && (
                <>
                  <CategoryCol title="Perennials"         categoryName="Perennials"         items={perennialGroups['Perennials'] || []}         onNav={handleNav} />
                  <CategoryCol title="Annuals"            categoryName="Annuals"            items={perennialGroups['Annuals'] || []}            onNav={handleNav} />
                  <CategoryCol title="Ornamental Grasses" categoryName="Ornamental Grasses" items={perennialGroups['Ornamental Grasses'] || []} onNav={handleNav} />
                  <CategoryCol title="Herbs"              categoryName="Herbs"              items={perennialGroups['Herbs'] || []}              onNav={handleNav} />
                  <CategoryCol title="Vegetables"         categoryName="Vegetables"         items={perennialGroups['Vegetables'] || []}         onNav={handleNav} />
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

/* ─── Mega-menu column helpers (unchanged) ────────────────────────────── */

function MegaCol({ title, items, onNav, viewAllHref, viewAllLabel }: {
  title: string;
  items: string[];
  onNav: (e: React.MouseEvent, href: string) => void;
  viewAllHref?: string;
  viewAllLabel?: string;
}) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="text-xs font-barlow font-bold uppercase tracking-[0.2em] text-[#344C3D]/70 mb-4">{title}</h3>
      <ul className="space-y-3">
        {items.map((label) => (
          <li key={label}>
            <a
              href={`/products?category=${encodeURIComponent(label)}`}
              onClick={(e) => onNav(e, `/products?category=${encodeURIComponent(label)}`)}
              className="text-base font-barlow font-medium text-[#344C3D] hover:text-[#1f3329] transition-colors"
            >
              {label}
            </a>
          </li>
        ))}
        {viewAllHref && (
          <li>
            <a
              href={viewAllHref}
              onClick={(e) => onNav(e, viewAllHref)}
              className="text-sm font-barlow font-semibold text-[#7fb069] hover:text-[#1f3329] transition-colors"
            >
              {viewAllLabel || 'View All →'}
            </a>
          </li>
        )}
      </ul>
    </div>
  );
}

function TagCol({ title, items, tag, onNav }: {
  title: string;
  items: string[];
  tag: string;
  onNav: (e: React.MouseEvent, href: string) => void;
}) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="text-xs font-barlow font-bold uppercase tracking-[0.2em] text-[#344C3D]/70 mb-4">{title}</h3>
      <ul className="space-y-3">
        {items.map((label) => (
          <li key={label}>
            <a
              href={`/products?search=${encodeURIComponent(label)}&tag=${tag}`}
              onClick={(e) => onNav(e, `/products?search=${encodeURIComponent(label)}&tag=${tag}`)}
              className="text-base font-barlow font-medium text-[#344C3D] hover:text-[#1f3329] transition-colors"
            >
              {label}
            </a>
          </li>
        ))}
        <li>
          <a
            href={`/products?tag=${tag}`}
            onClick={(e) => onNav(e, `/products?tag=${tag}`)}
            className="text-sm font-barlow font-semibold text-[#7fb069] hover:text-[#1f3329] transition-colors"
          >
            View All {title} →
          </a>
        </li>
      </ul>
    </div>
  );
}

/**
 * CategoryCol — visual twin of TagCol but driven by a real top-level
 * category instead of a product tag. Used by the SHRUBS and PERENNIALS
 * mega menus where products aren't tagged but live in dedicated
 * categories (Shrubs, Boxwood, Hydrangeas, Roses, Perennials, Annuals,
 * Ornamental Grasses, Herbs, Vegetables).
 *
 * Each item links to a category-scoped product search so clicking
 * "Hydrangea 'Endless Summer'" lands you on /products?category=Hydrangeas
 * pre-filtered with that name in the search box. The "View All" footer
 * jumps to the unfiltered category listing.
 */
function CategoryCol({ title, items, categoryName, onNav }: {
  title: string;
  items: string[];
  categoryName: string;
  onNav: (e: React.MouseEvent, href: string) => void;
}) {
  if (!items.length) return null;
  const buildHref = (label: string) =>
    `/products?search=${encodeURIComponent(label)}&category=${encodeURIComponent(categoryName)}`;
  const viewAllHref = `/products?category=${encodeURIComponent(categoryName)}`;
  return (
    <div>
      <h3 className="text-xs font-barlow font-bold uppercase tracking-[0.2em] text-[#344C3D]/70 mb-4">{title}</h3>
      <ul className="space-y-3">
        {items.map((label) => (
          <li key={label}>
            <a
              href={buildHref(label)}
              onClick={(e) => onNav(e, buildHref(label))}
              className="text-base font-barlow font-medium text-[#344C3D] hover:text-[#1f3329] transition-colors"
            >
              {label}
            </a>
          </li>
        ))}
        <li>
          <a
            href={viewAllHref}
            onClick={(e) => onNav(e, viewAllHref)}
            className="text-sm font-barlow font-semibold text-[#7fb069] hover:text-[#1f3329] transition-colors"
          >
            View All {title} →
          </a>
        </li>
      </ul>
    </div>
  );
}

/* ─── Slide-from-left sidebar drawer ──────────────────────────────────── */

function SidebarMenu({ hasStaffAccess, userRole, isLoggedIn, displayName }: {
  hasStaffAccess: boolean;
  userRole: string | undefined;
  isLoggedIn: boolean;
  displayName: string;
}) {
  const [drawerSearch, setDrawerSearch] = useState('');
  const router = useRouter();

  const handleLogout = async () => { await signOut({ callbackUrl: '/' }); };

  const handleDrawerSearch = () => {
    if (drawerSearch.trim()) {
      router.push(`/search?q=${encodeURIComponent(drawerSearch)}`);
    }
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        {/* 44px min touch target per Apple HIG */}
        <button
          aria-label="Menu"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center -ml-2"
        >
          <Menu className="h-5 w-5" />
        </button>
      </SheetTrigger>

      {/* Slide from LEFT with spring-timed animation */}
      <SheetContent
        side="left"
        className="w-80 p-0 h-[100dvh]"
        style={{ animationTimingFunction: SPRING_EASE }}
      >
        <div className="flex h-full flex-col">
          {/* Drawer header — logo (also enlarged to feel cohesive with the bigger header mark) */}
          <SheetHeader className="px-5 py-5 border-b">
            <SheetTitle className="text-left">
              <CloudinaryLogo
                publicId="logos/twinbrook-farms-logo"
                alt="Twinbrook Farms"
                className="h-14 w-auto"
                fallbackText="TWINBROOK FARMS"
                cloudName={process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "dparexs3h"}
              />
            </SheetTitle>
          </SheetHeader>

          {/* Search bar — prominent at top of drawer */}
          <div className="px-4 py-3 border-b">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={drawerSearch}
                onChange={(e) => setDrawerSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleDrawerSearch()}
                placeholder="Search plants, trees, shrubs..."
                className="pl-10 text-base"
              />
            </div>
          </div>

          {/* Scrollable nav links */}
          <div className="flex-1 overflow-y-auto">
            <nav className="mt-2 space-y-1 px-2 pb-24">
              {/* Shop section */}
              <div className="px-3 pt-2 pb-1 text-[11px] font-barlow uppercase tracking-[0.2em] text-[#344C3D]/70 font-semibold">
                Shop
              </div>
              {[
                { label: 'Home', href: '/' },
                { label: 'All Products', href: '/products' },
                { label: 'New Arrivals', href: '/products?sortBy=createdAt&sortOrder=desc' },
                { label: 'On Sale', href: '/products?onSale=true' },
                { label: 'Trees', href: '/products?category=Trees' },
                { label: 'Shrubs', href: '/products?category=Shrubs' },
                { label: 'Perennials', href: '/products?category=Perennials' },
              ].map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="block rounded-md px-3 py-2 text-sm hover:bg-muted transition-colors"
                >
                  {l.label}
                </Link>
              ))}

              {/* Tools section */}
              <Separator className="my-3" />
              <div className="px-3 pt-2 pb-1 text-[11px] font-barlow uppercase tracking-[0.2em] text-[#344C3D]/70 font-semibold">
                Tools
              </div>
              <Link href="/search" className="block rounded-md px-3 py-2 text-sm hover:bg-muted">Search</Link>
              <Link href="/favorites" className="block rounded-md px-3 py-2 text-sm hover:bg-muted">Wishlist</Link>
              <Link href="/plant-recognition" className="block rounded-md px-3 py-2 text-sm hover:bg-muted">AI Plant ID</Link>

              {/* Staff section — role-gated */}
              {hasStaffAccess && (
                <>
                  <Separator className="my-3" />
                  <div className="px-3 pt-2 pb-1 text-[11px] font-barlow uppercase tracking-[0.2em] text-[#344C3D]/70 font-semibold">
                    Staff
                  </div>
                  <Link href="/staff/timeclock" className="block rounded-md px-3 py-2 text-sm hover:bg-muted">Time Clock</Link>
                  <Link href="/staff/tasks" className="block rounded-md px-3 py-2 text-sm hover:bg-muted">My Tasks</Link>
                  {(['MANAGER', 'ADMIN', 'ORDERING_MANAGER', 'INVENTORY_MANAGER'].includes(userRole || '')) && (
                    <>
                      <Link href="/admin/schedule" className="block rounded-md px-3 py-2 text-sm hover:bg-muted">Schedule</Link>
                      <Link href="/admin/tasks" className="block rounded-md px-3 py-2 text-sm hover:bg-muted">All Tasks</Link>
                      <Link href="/admin/purchase-orders" className="block rounded-md px-3 py-2 text-sm hover:bg-muted">Purchase Orders</Link>
                      <Link href="/admin/invoice-analyzer" className="block rounded-md px-3 py-2 text-sm hover:bg-muted">Invoice Analyzer</Link>
                    </>
                  )}
                </>
              )}

              {/* Account section — at bottom of drawer per best practice */}
              <Separator className="my-3" />
              <div className="px-3 pt-2 pb-1 text-[11px] font-barlow uppercase tracking-[0.2em] text-[#344C3D]/70 font-semibold">
                Account
              </div>
              {isLoggedIn ? (
                <>
                  <div className="px-3 py-2 text-sm flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    {displayName}
                  </div>
                  <Link href="/profile" className="block rounded-md px-3 py-2 text-sm hover:bg-muted">My Profile</Link>
                  <button
                    onClick={handleLogout}
                    className="w-full text-left rounded-md px-3 py-2 text-sm hover:bg-muted text-destructive flex items-center gap-2"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </>
              ) : (
                <Link
                  href="/auth/signin"
                  className="block rounded-md px-3 py-2 text-sm hover:bg-muted flex items-center gap-2"
                >
                  <User className="h-4 w-4" />
                  Sign In
                </Link>
              )}
            </nav>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
