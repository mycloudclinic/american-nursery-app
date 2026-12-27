import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

/**
 * GET /api/products/slug/[slug] - Get product by slug
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const { slug } = params;
    const session = await getServerSession(authOptions);

    // Find product by slug
    const product = await prisma.product.findFirst({
      where: {
        slug: slug,
        isActive: true,
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        images: {
          orderBy: [
            { isPrimary: 'desc' },
            { sortOrder: 'asc' },
          ],
        },
        inventory: {
          select: {
            quantity: true,
            reservedQuantity: true,
            location: true,
          },
        },
        variants: {
          where: { isActive: true },
          include: {
            attributes: true,
            inventory: {
              select: {
                quantity: true,
                reservedQuantity: true,
              },
            },
          },
          orderBy: { sortOrder: 'asc' },
        },
        tags: {
          select: { tag: true },
        },
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    // Calculate available quantity
    const totalStock = product.inventory.reduce(
      (total, inv) => total + inv.quantity,
      0
    );
    const reservedStock = product.inventory.reduce(
      (total, inv) => total + inv.reservedQuantity,
      0
    );
    const availableStock = totalStock - reservedStock;

    // Helper to parse size label from a string (preserve qualifiers like "heavy")
    const parseSizeFromString = (name: string) => {
      const paren = name.match(/\(([^)]*?)\)/g);
      if (paren) {
        const hit = paren
          .map(p => p.replace(/[()]/g, '').trim())
          .find(p => /(\d|gal|gallon|ft|'|inch|in)/i.test(p));
        if (hit) {
          // Append qualifiers if missing
          const q = [] as string[];
          if (!/\bheavy\b/i.test(hit) && /\bheavy\b/i.test(name)) q.push('heavy');
          if (!/\bB\s*&\s*B\b/i.test(hit) && /\bB\s*&\s*B\b/i.test(name)) q.push('B&B');
          if (!/\bStd\b/i.test(hit) && /\bStd\b/i.test(name)) q.push('Std');
          return (hit + (q.length ? ' ' + q.join(' ') : '')).trim();
        }
      }
      const n = name.toLowerCase();
      const isHeavy = /\bheavy\b/i.test(name);
      const isBB = /\bB\s*&\s*B\b/i.test(name);
      const isStd = /\bStd\b/i.test(name);
      const heightRange = n.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*(?:'|ft|feet)/);
      if (heightRange) return `${heightRange[1]}-${heightRange[2]}'${isHeavy ? ' heavy' : ''}${isBB ? ' B&B' : ''}${isStd ? ' Std' : ''}`.trim();
      const singleFeet = n.match(/(\d+(?:\.\d+)?)\s*(?:'|ft|feet)/);
      if (singleFeet) return `${singleFeet[1]}'${isHeavy ? ' heavy' : ''}${isBB ? ' B&B' : ''}${isStd ? ' Std' : ''}`.trim();
      const inches = n.match(/(\d+(?:\.\d+)?)\s*(?:"|in|inch)/);
      if (inches) return `${inches[1]}"${isHeavy ? ' heavy' : ''}${isBB ? ' B&B' : ''}${isStd ? ' Std' : ''}`.trim();
      const hash = n.match(/#\s?(\d+(?:\.\d+)?)/);
      if (hash) return `#${hash[1]}${isHeavy ? ' heavy' : ''}${isBB ? ' B&B' : ''}${isStd ? ' Std' : ''}`.trim();
      const gal = n.match(/(\d+(?:\.\d+)?)\s*(?:g|gal|gallon)s?/);
      if (gal) return `${gal[1]} gal${isHeavy ? ' heavy' : ''}${isBB ? ' B&B' : ''}${isStd ? ' Std' : ''}`.trim();
      return null;
    };

    // Transform variants
    const transformedVariants = (product.variants || []).map(v => {
      const availableQuantity = v.inventory.reduce(
        (acc, inv) => acc + inv.quantity - inv.reservedQuantity,
        0
      );
      const sizeAttr = v.attributes.find(a => a.name.toLowerCase() === 'size');
      const sizeToken = sizeAttr?.value || parseSizeFromString(v.name) || null;
      return {
        id: `${product.id}:${v.sku}`,
        variantId: (v as any).id,
        name: v.name,
        sku: v.sku,
        sizeLabel: sizeToken,
        sortOrder: v.sortOrder,
        availableQuantity,
        retailPrice: v.retailSalePrice || v.retailPrice || undefined,
        wholesalePrice: v.wholesaleSalePrice || v.wholesalePrice || undefined,
        attributes: v.attributes,
      };
    });

    // If no inline variants, try to aggregate sibling sizes (cross-supplier, by species/common/core name)
    let siblingVariants: any[] = [];
    if (!transformedVariants.length) {
      try {
        // Primary species mapping (scientific + common names)
        const species = await prisma.plantSpeciesMapping.findFirst({
          where: { productId: product.id },
          select: { scientificName: true, commonNames: true },
        });

        // Build a loose base-name by stripping size tokens
        const stripSize = (n: string) => n
          .replace(/#\s?\d+(?:\.\d+)?/gi, '')
          .replace(/\d+(?:\.\d+)?\s*(?:g|gal|gallon)s?/gi, '')
          .replace(/\d+(?:\.\d+)?\s*(?:'|ft|feet)/gi, '')
          .replace(/\d+(?:\.\d+)?\s*(?:"|in|inch)/gi, '')
          .replace(/[()]/g, ' ')
          .replace(/[–-]\s*$/g, '')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase();

        const baseName = stripSize(product.name || '');

        // Collect candidate product IDs by scientific name first
        let candidateIds: string[] = [];
        if (species?.scientificName) {
          const sameSpecies = await prisma.plantSpeciesMapping.findMany({
            where: { scientificName: species.scientificName },
            select: { productId: true },
            take: 500,
          });
          candidateIds = Array.from(new Set(sameSpecies.map(s => s.productId).filter(Boolean))) as string[];
        }

        // Build robust token-based query on core name (no parentheses)
        const coreName = (product.name || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
        const tokens = coreName
          .split(' ')
          .map(t => t.trim())
          .filter(t => t.length >= 3);

        const andTokens = tokens.map(t => ({ name: { contains: t, mode: 'insensitive' as const } }));
        // Also OR scientific-name candidates and common name tokens
        const commonTokenAnds: any[] = [];
        if (species?.commonNames?.length) {
          for (const cname of species.commonNames) {
            const parts = cname.split(' ').map(p => p.trim()).filter(p => p.length >= 3);
            commonTokenAnds.push({ AND: parts.map(p => ({ name: { contains: p, mode: 'insensitive' as const } })) });
          }
        }

        const siblingPool = await prisma.product.findMany({
          where: {
            isActive: true,
            OR: [
              ...(candidateIds.length ? [{ id: { in: candidateIds } }] : []),
              ...(andTokens.length ? [{ AND: andTokens }] : []),
              ...commonTokenAnds,
            ],
          },
          select: {
            id: true,
            name: true,
            slug: true,
            sku: true,
            retailPrice: true,
            retailSalePrice: true,
            wholesalePrice: true,
            wholesaleSalePrice: true,
          },
          take: 500,
        });

        // Normalize to same base core (remove parentheses entirely) and synthesize size options
        const core = (n: string) => (n || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
        const baseCore = core(product.name || '');
        const siblings = siblingPool.filter(s => core(s.name || '') === baseCore && !!parseSizeFromString(s.name || ''));

        // Include the current product as one of the size options
        const currentSizeLabel = (product as any).sizeLabel || parseSizeFromString(product.name || '') || null;
        const currentVariant = {
          id: `${product.id}:${product.sku}`,
          name: product.name,
          sku: product.sku,
          sizeLabel: currentSizeLabel,
          availableQuantity: 1,
          retailPrice: product.retailSalePrice || product.retailPrice || (product as any).price || undefined,
          wholesalePrice: product.wholesaleSalePrice || product.wholesalePrice || undefined,
        };

        siblingVariants = [currentVariant, ...siblings
          .filter(s => s.id !== product.id)
          .map(s => ({
            id: `${s.id}:${s.sku}`,
            name: s.name,
            sku: s.sku,
            sizeLabel: (s as any).sizeLabel || parseSizeFromString(s.name || '') || null,
            availableQuantity: 1,
            retailPrice: s.retailSalePrice || s.retailPrice || undefined,
            wholesalePrice: s.wholesaleSalePrice || s.wholesalePrice || undefined,
          }))];
      } catch (_) {}

      // Fallback: name-based siblings across all products using core name without parentheses
      if (siblingVariants.length < 2) {
        try {
          const baseName = (product.name || '').toLowerCase()
            .replace(/#\s?\d+(?:\.\d+)?/gi, '')
            .replace(/\d+(?:\.\d+)?\s*(?:g|gal|gallon)s?/gi, '')
            .replace(/\d+(?:\.\d+)?\s*(?:'|ft|feet)/gi, '')
            .replace(/\d+(?:\.\d+)?\s*(?:"|in|inch)/gi, '')
            .replace(/[()]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

          const byName = await prisma.product.findMany({
            where: {
              isActive: true,
              name: { contains: baseName, mode: 'insensitive' },
            },
            select: {
              id: true,
              name: true,
              slug: true,
              sku: true,
              retailPrice: true,
              retailSalePrice: true,
              wholesalePrice: true,
              wholesaleSalePrice: true,
            },
            take: 100,
          });

          const stripSizeLoose = (n: string) => n
            .toLowerCase()
            .replace(/#\s?\d+(?:\.\d+)?/gi, '')
            .replace(/\d+(?:\.\d+)?\s*(?:g|gal|gallon)s?/gi, '')
            .replace(/\d+(?:\.\d+)?\s*(?:'|ft|feet)/gi, '')
            .replace(/\d+(?:\.\d+)?\s*(?:"|in|inch)/gi, '')
            .replace(/[()]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

          const baseLoose = stripSizeLoose(product.name || '');

          const siblingsByName = [
            {
              id: `${product.id}:${product.sku}`,
              name: product.name,
              sku: product.sku,
              sizeLabel: parseSizeFromString(product.name || '') || null,
              availableQuantity: undefined,
              retailPrice: product.retailSalePrice || product.retailPrice || (product as any).price || undefined,
              wholesalePrice: product.wholesaleSalePrice || product.wholesalePrice || undefined,
            },
            ...byName
              .filter(s => stripSizeLoose(s.name || '') === baseLoose && s.id !== product.id)
              .map(s => ({
                id: `${s.id}:${s.sku}`,
                name: s.name,
                sku: s.sku,
                sizeLabel: parseSizeFromString(s.name || '') || null,
                availableQuantity: undefined,
                retailPrice: s.retailSalePrice || s.retailPrice || undefined,
                wholesalePrice: s.wholesaleSalePrice || s.wholesalePrice || undefined,
              })),
          ];

          if (siblingsByName.length > siblingVariants.length) {
            siblingVariants = siblingsByName;
          }
        } catch (_) {}
      }
    }

    // Format response for frontend
    const formattedProduct = {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      shortDescription: product.shortDescription,
      sku: product.sku,
      barcode: product.barcode,
      category: product.category?.name,
      
      // Pricing - Include both formats for compatibility
      price: product.price, // Main price field expected by ProductDetail
      retailPrice: product.retailPrice,
      retailSalePrice: product.retailSalePrice,
      wholesalePrice: product.wholesalePrice,
      wholesaleSalePrice: product.wholesaleSalePrice,
      cost: product.cost,
      minQuantityWholesale: product.minQuantityWholesale,
      wholesaleDiscountPercent: product.wholesaleDiscountPercent,
      priceValidUntil: product.priceValidUntil?.toISOString(),
      
      // Plant-specific attributes
      plantType: product.plantType,
      sunRequirement: product.sunRequirement,
      waterRequirement: product.waterRequirement,
      soilType: product.soilType,
      hardinessZone: product.hardinessZone,
      bloomTime: product.bloomTime,
      matureSize: product.matureSize,
      plantSpacing: product.plantSpacing,
      plantDepth: product.plantDepth,
      
      // Care instructions
      careInstructions: product.careInstructions,
      plantingTips: product.plantingTips,
      
      // Media
      images: product.images.map(img => ({
        url: img.url,
        alt: img.alt,
        isPrimary: img.isPrimary,
      })),
      
      // Commerce
      weight: product.weight,
      dimensions: product.dimensions,
      isActive: product.isActive,
      inStock: availableStock > 0,
      stockLevel: availableStock,
      variants: transformedVariants.length ? transformedVariants : siblingVariants,
      tags: (product.tags || []).map(t => t.tag),
      // Grouped sibling sizes placeholder (optional)
      
      // Timestamps
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    };

    return NextResponse.json(formattedProduct);
    
  } catch (error) {
    console.error('Error fetching product by slug:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
