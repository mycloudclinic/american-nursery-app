import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/mega-menu
 * Returns dynamic mega menu groupings derived from categories and product availability
 * Query: section=TREES|SHRUBS|PERENNIALS (optional)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const section = searchParams.get('section');

    // Fetch top categories
    const topCategories = await prisma.category.findMany({
      where: { isActive: true, parentId: null },
      select: { id: true, name: true, slug: true },
      orderBy: { sortOrder: 'asc' },
    });

    // Build groups based on section
    const byName = (name: string) => topCategories.find(c => c.name.toLowerCase() === name.toLowerCase());
    const exists = (names: string[]) => names.filter(n => Boolean(byName(n))).map(n => (byName(n) as any).name);

    /**
     * Strip size suffixes like "(#3)" / "(2-2.5'c)" / "- foo" from product names
     * so duplicates across sizes collapse into one display row.
     * Shared by both helpers below.
     */
    function cleanProductName(raw: string): string {
      return raw
        .replace(/\s*\(.*\)/, '')
        .replace(/\s*#\d+$/, '')
        .replace(/-\s+/g, ' ')
        .trim();
    }

    /** Top N unique cleaned product names for a tag inside given category IDs. */
    async function getTaggedNames(tag: string, categoryIds: string[], limit: number): Promise<string[]> {
      const products = await prisma.product.findMany({
        where: {
          isActive: true,
          categoryId: { in: categoryIds },
          tags: { some: { tag } },
        },
        select: { name: true },
        orderBy: { name: 'asc' },
      });
      const seen = new Set<string>();
      const names: string[] = [];
      for (const prod of products) {
        const clean = cleanProductName(prod.name);
        const key = clean.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          names.push(clean);
        }
      }
      return names.slice(0, limit);
    }

    /**
     * Top N unique cleaned product names within a single category — used by the
     * SHRUBS and PERENNIALS mega menus where products aren't tagged but live in
     * dedicated top-level categories (Shrubs, Boxwood, Hydrangeas, Roses, etc.)
     */
    async function getCategoryProductNames(categoryId: string, limit: number): Promise<string[]> {
      const products = await prisma.product.findMany({
        where: { isActive: true, categoryId },
        select: { name: true },
        orderBy: { name: 'asc' },
      });
      const seen = new Set<string>();
      const names: string[] = [];
      for (const prod of products) {
        const clean = cleanProductName(prod.name);
        const key = clean.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          names.push(clean);
        }
      }
      return names.slice(0, limit);
    }

    const groups: Record<string, string[]> = {};
    if (!section || section === 'TREES') {
      // Collect category IDs for Trees + Evergreens + Japanese Maples
      const treesCat = byName('Trees');
      const evCat = byName('Evergreens');
      const jmCat = byName('Japanese Maples');
      const treeCatIds = [treesCat?.id, evCat?.id, jmCat?.id].filter(Boolean) as string[];

      groups['Deciduous'] = treesCat ? await getTaggedNames('deciduous', [treesCat.id], 5) : [];
      groups['Evergreen'] = await getTaggedNames('evergreen', treeCatIds, 5);
      groups['Japanese Maples'] = await getTaggedNames('japanese', treeCatIds, 5);
      groups['Flowering Trees'] = treesCat ? await getTaggedNames('flowering', [treesCat.id], 5) : [];
      groups['Ornamental'] = await getTaggedNames('ornamental', treeCatIds, 5);
    }
    if (!section || section === 'SHRUBS') {
      // SHRUBS now mirrors the TREES design — multiple columns, each backed by
      // a real top-level category, listing actual product names in that bucket.
      const shrubs = byName('Shrubs');
      const boxwood = byName('Boxwood');
      const hydrangeas = byName('Hydrangeas');
      const roses = byName('Roses');
      groups['Shrubs']     = shrubs     ? await getCategoryProductNames(shrubs.id, 5)     : [];
      groups['Boxwood']    = boxwood    ? await getCategoryProductNames(boxwood.id, 5)    : [];
      groups['Hydrangeas'] = hydrangeas ? await getCategoryProductNames(hydrangeas.id, 5) : [];
      groups['Roses']      = roses      ? await getCategoryProductNames(roses.id, 5)      : [];
    }
    if (!section || section === 'PERENNIALS') {
      // PERENNIALS mega — 5 columns spanning the full perennial-adjacent palette.
      const perennials = byName('Perennials');
      const annuals    = byName('Annuals');
      const grasses    = byName('Ornamental Grasses');
      const herbs      = byName('Herbs');
      const vegetables = byName('Vegetables');
      groups['Perennials']         = perennials ? await getCategoryProductNames(perennials.id, 5) : [];
      groups['Annuals']            = annuals    ? await getCategoryProductNames(annuals.id, 5)    : [];
      groups['Ornamental Grasses'] = grasses    ? await getCategoryProductNames(grasses.id, 5)    : [];
      groups['Herbs']              = herbs      ? await getCategoryProductNames(herbs.id, 5)      : [];
      groups['Vegetables']         = vegetables ? await getCategoryProductNames(vegetables.id, 5) : [];
    }

    return NextResponse.json({ groups });
  } catch (error) {
    console.error('Error building mega menu:', error);
    return NextResponse.json({ groups: {} }, { status: 200 });
  }
}


