import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Validation schema for creating/updating products
const createProductSchema = z.object({
  name: z.string().min(1, 'Product name is required'),
  slug: z.string().min(1, 'Slug is required'),
  description: z.string().optional(),
  shortDescription: z.string().optional(),
  sku: z.string().min(1, 'SKU is required'),
  barcode: z.string().optional(),
  
  // Pricing
  price: z.number().positive('Price must be positive'),
  retailPrice: z.number().positive('Retail price is required'),
  retailSalePrice: z.number().positive().optional(),
  wholesalePrice: z.number().positive().optional(),
  cost: z.number().positive().optional(),
  
  // Physical attributes
  weight: z.number().positive().optional(),
  dimensions: z.string().optional(),
  
  // Plant-specific attributes
  plantType: z.enum(['ANNUAL', 'PERENNIAL', 'SHRUB', 'TREE', 'HOUSEPLANT', 'SUCCULENT', 'HERB', 'VEGETABLE', 'BULB', 'GRASS', 'FERN', 'VINE']).optional(),
  sunRequirement: z.enum(['FULL_SUN', 'PARTIAL_SUN', 'PARTIAL_SHADE', 'FULL_SHADE']).optional(),
  waterRequirement: z.enum(['LOW', 'MODERATE', 'HIGH', 'VERY_HIGH']).optional(),
  soilType: z.enum(['CLAY', 'SANDY', 'LOAMY', 'WELL_DRAINING', 'MOIST', 'DRY']).optional(),
  hardinessZone: z.string().optional(),
  bloomTime: z.string().optional(),
  matureSize: z.string().optional(),
  plantSpacing: z.string().optional(),
  plantDepth: z.string().optional(),
  
  // Care instructions
  careInstructions: z.string().optional(),
  plantingTips: z.string().optional(),
  
  // Product status
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED', 'OUT_OF_STOCK']).default('DRAFT'),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isDigital: z.boolean().default(false),
  requiresShipping: z.boolean().default(true),
  
  // SEO
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  metaKeywords: z.string().optional(),
  
  // Relations
  categoryId: z.string().min(1, 'Category is required'),
});

// Query parameters schema for filtering products
const querySchema = z.object({
  page: z.string().transform(Number).pipe(z.number().min(1)).default('1'),
  limit: z.string().transform(Number).pipe(z.number().min(1).max(100)).default('20'),
  category: z.string().optional(),
  plantType: z.string().optional(),
  sunRequirement: z.string().optional(),
  waterRequirement: z.string().optional(),
  soilType: z.string().optional(),
  search: z.string().optional(),
  status: z.string().optional(),
  featured: z.string().transform(val => val === 'true').optional(),
  priceMin: z.string().transform(Number).pipe(z.number().min(0)).optional(),
  priceMax: z.string().transform(Number).pipe(z.number().min(0)).optional(),
  sortBy: z.enum(['name', 'price', 'createdAt', 'updatedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  // Size filters (computed from product name)
  sizeType: z.enum(['HEIGHT', 'CONTAINER']).optional(),
  sizeMin: z.string().transform(Number).optional(), // feet for HEIGHT, gallons for CONTAINER
  sizeMax: z.string().transform(Number).optional(),
  sizeRangeFeet: z.string().optional(), // e.g. "4-5" -> min=4,max=5
  // Tag filters
  tag: z.string().optional(),
  tags: z.string().optional(), // comma-separated
});

/**
 * GET /api/products
 * Retrieve products with filtering, pagination, and role-based pricing
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const { searchParams } = new URL(request.url);
    
    // Parse and validate query parameters
    const queryParams = Object.fromEntries(searchParams.entries());
    const {
      page,
      limit,
      category,
      plantType,
      sunRequirement,
      waterRequirement,
      soilType,
      search,
      status,
      featured,
      priceMin,
      priceMax,
      sortBy,
      sortOrder,
      sizeType,
      sizeMin,
      sizeMax,
      sizeRangeFeet,
      tag,
      tags,
    } = querySchema.parse(queryParams);

    // Resolve category parameter: allow id, slug, or name
    let categoryFilterId: string | undefined = undefined;
    if (category) {
      try {
        // Try ID directly
        const byId = await prisma.category.findUnique({ where: { id: category } });
        if (byId) {
          categoryFilterId = byId.id;
        } else {
          // Try slug or name (case-insensitive)
          const bySlugOrName = await prisma.category.findFirst({
            where: {
              OR: [
                { slug: category },
                { name: { equals: category, mode: 'insensitive' } },
              ],
            },
            select: { id: true },
          });
          if (bySlugOrName) categoryFilterId = bySlugOrName.id;
        }
      } catch (_) {}
    }

    // Build where clause for filtering
    const where: any = {
      isActive: true,
    };

    // Add filters
    if (categoryFilterId) where.categoryId = categoryFilterId;
    if (plantType) where.plantType = plantType;
    if (sunRequirement) where.sunRequirement = sunRequirement;
    if (waterRequirement) where.waterRequirement = waterRequirement;
    if (soilType) where.soilType = soilType;
    if (status) where.status = status;
    if (featured !== undefined) where.isFeatured = featured;
    
    // Tag filtering - supports single tag or comma-separated list
    const tagList = ((): string[] | undefined => {
      if (tags) {
        return tags.split(',').map(t => t.trim()).filter(Boolean);
      }
      if (tag) return [tag];
      return undefined;
    })();
    if (tagList && tagList.length > 0) {
      where.tags = {
        some: {
          OR: tagList.map(t => ({ tag: { equals: t, mode: 'insensitive' as const } })),
        },
      };
    }
    
    // Search functionality
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Price filtering (use appropriate price based on user role)
    const isWholesale = session?.user?.role === 'WHOLESALE_CUSTOMER';
    const priceField = isWholesale ? 'wholesalePrice' : 'price';
    
    if (priceMin !== undefined || priceMax !== undefined) {
      where[priceField] = {};
      if (priceMin !== undefined) where[priceField].gte = priceMin;
      if (priceMax !== undefined) where[priceField].lte = priceMax;
    }

    // Calculate pagination
    const skip = (page - 1) * limit;

    // Get products with relations
    const [products, totalCount] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          supplier: {
            select: {
              id: true,
              name: true,
              businessName: true,
            },
          },
          images: {
            where: { isPrimary: true },
            take: 1,
            orderBy: { sortOrder: 'asc' },
          },
          variants: {
            where: { isActive: true },
            include: {
              inventory: {
                select: {
                  quantity: true,
                  reservedQuantity: true,
                },
              },
            },
            orderBy: { sortOrder: 'asc' },
          },
          inventory: {
            select: {
              quantity: true,
              reservedQuantity: true,
              location: true,
            },
          },
          tags: {
            select: {
              tag: true,
            },
          },
          reviews: {
            select: {
              rating: true,
            },
          },
        },
        orderBy: {
          [sortBy]: sortOrder,
        },
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    // Helper to parse size from name (height in feet or container gallons)
    const parseSizeFromName = (name: string) => {
      const result: any = { token: null, type: null };
      const n = name.toLowerCase();
      // Height like 7-8', 4 – 5 ft, 18"
      const heightRange = n.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*(?:'|ft|feet)/);
      if (heightRange) {
        result.type = 'HEIGHT';
        result.token = `${heightRange[1]}-${heightRange[2]}'`;
        result.feetMin = parseFloat(heightRange[1]);
        result.feetMax = parseFloat(heightRange[2]);
        result.feetAvg = (result.feetMin + result.feetMax) / 2;
        return result;
      }
      const singleFeet = n.match(/(\d+(?:\.\d+)?)\s*(?:'|ft|feet)/);
      if (singleFeet) {
        result.type = 'HEIGHT';
        result.token = `${singleFeet[1]}'`;
        result.feetMin = parseFloat(singleFeet[1]);
        result.feetMax = parseFloat(singleFeet[1]);
        result.feetAvg = result.feetMin;
        return result;
      }
      const inches = n.match(/(\d+(?:\.\d+)?)\s*(?:"|in|inch)/);
      if (inches) {
        result.type = 'HEIGHT';
        const ft = parseFloat(inches[1]) / 12;
        result.token = `${inches[1]}"`;
        result.feetMin = ft;
        result.feetMax = ft;
        result.feetAvg = ft;
        return result;
      }
      // Container like #10, 3 gal, 7g
      const hash = n.match(/#\s?(\d+(?:\.\d+)?)/);
      if (hash) {
        result.type = 'CONTAINER';
        result.token = `#${hash[1]}`;
        result.gallons = parseFloat(hash[1]);
        return result;
      }
      const gal = n.match(/(\d+(?:\.\d+)?)\s*(?:g|gal|gallon)s?/);
      if (gal) {
        result.type = 'CONTAINER';
        result.token = `${gal[1]} gal`;
        result.gallons = parseFloat(gal[1]);
        return result;
      }
      return result;
    };

    // Transform products for response (handle pricing based on user role)
    const transformedProducts = products.map(product => {
      const sizeInfo = parseSizeFromName(product.name || '');
      const availableQuantity = product.inventory.reduce(
        (total, inv) => total + inv.quantity - inv.reservedQuantity,
        0
      );

      // Calculate average rating
      const avgRating = product.reviews.length > 0
        ? product.reviews.reduce((sum, review) => sum + review.rating, 0) / product.reviews.length
        : null;

      // Return appropriate pricing based on user role
      const pricing = isWholesale && product.wholesalePrice
        ? {
            price: product.wholesalePrice,
            originalPrice: product.retailPrice || product.price,
            isWholesalePrice: true,
          }
        : {
            price: product.retailSalePrice || product.retailPrice || product.price,
            originalPrice: product.retailSalePrice ? (product.retailPrice || product.price) : null,
            isWholesalePrice: false,
          };

      return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        shortDescription: product.shortDescription,
        sku: product.sku,
        // Stock flags for frontend list views
        inStock: availableQuantity > 0,
        stockLevel: availableQuantity,
        sizeToken: sizeInfo.token,
        sizeType: sizeInfo.type,
        sizeGallons: sizeInfo.gallons,
        sizeFeetMin: sizeInfo.feetMin,
        sizeFeetMax: sizeInfo.feetMax,
        ...pricing,
        retailPrice: product.retailPrice,
        wholesalePrice: product.wholesalePrice,
        weight: product.weight,
        dimensions: product.dimensions,
        
        // Plant attributes
        plantType: product.plantType,
        sunRequirement: product.sunRequirement,
        waterRequirement: product.waterRequirement,
        soilType: product.soilType,
        hardinessZone: product.hardinessZone,
        bloomTime: product.bloomTime,
        matureSize: product.matureSize,
        
        // Status
        status: product.status,
        isFeatured: product.isFeatured,
        requiresShipping: product.requiresShipping,
        
        // Relations
        category: product.category,
        supplier: product.supplier,
        primaryImage: product.images[0] || null,
        variantCount: product.variants.length,
        availableQuantity,
        tags: product.tags.map(t => t.tag),
        averageRating: avgRating,
        reviewCount: product.reviews.length,
        
        // Timestamps
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
        publishedAt: product.publishedAt,
      };
    });

    // Apply computed size filter if requested
    let filtered = transformedProducts;
    let computedTotal = totalCount;
    if (sizeType || sizeRangeFeet) {
      let minF = sizeMin;
      let maxF = sizeMax;
      if (!minF && !maxF && sizeRangeFeet) {
        const m = sizeRangeFeet.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/);
        if (m) {
          minF = parseFloat(m[1]);
          maxF = parseFloat(m[2]);
        }
      }
      filtered = transformedProducts.filter(p => {
        if (sizeType === 'HEIGHT') {
          if (minF === undefined && maxF === undefined) return true;
          const v = typeof p.sizeFeetMin === 'number' ? (p.sizeFeetMax ? (p.sizeFeetMin + p.sizeFeetMax) / 2 : p.sizeFeetMin) : undefined;
          if (v === undefined) return false;
          if (minF !== undefined && v < (minF as number)) return false;
          if (maxF !== undefined && v > (maxF as number)) return false;
          return true;
        }
        if (sizeType === 'CONTAINER') {
          if (minF === undefined && maxF === undefined) return true;
          const g = p.sizeGallons as number | undefined;
          if (g === undefined) return false;
          if (minF !== undefined && g < (minF as number)) return false;
          if (maxF !== undefined && g > (maxF as number)) return false;
          return true;
        }
        return true;
      });
      computedTotal = filtered.length;
    }

    // Calculate pagination info
    const totalPages = Math.ceil((filtered ? filtered.length : totalCount) / limit);
    const hasNextPage = page < totalPages;
    const hasPreviousPage = page > 1;

    return NextResponse.json({
      products: filtered,
      pagination: {
        page,
        limit,
        totalCount: computedTotal,
        totalPages,
        hasNextPage,
        hasPreviousPage,
      },
      filters: {
        category,
        plantType,
        sunRequirement,
        waterRequirement,
        soilType,
        search,
        status,
        featured,
        priceRange: { min: priceMin, max: priceMax },
      },
    });

  } catch (error) {
    console.error('Error fetching products:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to fetch products' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/products
 * Create a new product (Admin/Manager only)
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    // Check authorization
    if (!session?.user || !['ADMIN', 'INVENTORY_MANAGER'].includes(session.user.role)) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const productData = createProductSchema.parse(body);

    // Check if SKU already exists
    const existingSku = await prisma.product.findUnique({
      where: { sku: productData.sku },
    });

    if (existingSku) {
      return NextResponse.json(
        { error: 'SKU already exists' },
        { status: 400 }
      );
    }

    // Check if slug already exists
    const existingSlug = await prisma.product.findUnique({
      where: { slug: productData.slug },
    });

    if (existingSlug) {
      return NextResponse.json(
        { error: 'Slug already exists' },
        { status: 400 }
      );
    }

    // Verify category exists
    const category = await prisma.category.findUnique({
      where: { id: productData.categoryId },
    });

    if (!category) {
      return NextResponse.json(
        { error: 'Category not found' },
        { status: 400 }
      );
    }

    // Create the product
    const product = await prisma.product.create({
      data: {
        ...productData,
        publishedAt: productData.status === 'PUBLISHED' ? new Date() : null,
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });

    return NextResponse.json({
      message: 'Product created successfully',
      product,
    }, { status: 201 });

  } catch (error) {
    console.error('Error creating product:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid product data', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to create product' },
      { status: 500 }
    );
  }
}
