import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Validation schema for product creation
const CreateProductSchema = z.object({
  name: z.string().min(2, 'Product name must be at least 2 characters'),
  slug: z.string().min(2, 'Slug is required'),
  description: z.string().optional(),
  shortDescription: z.string().optional(),
  sku: z.string().min(1, 'SKU is required'),
  barcode: z.string().optional(),
  category: z.string().optional(),
  
  // Dual Pricing
  retailPrice: z.number().positive('Retail price must be positive'),
  retailSalePrice: z.number().positive().optional(),
  wholesalePrice: z.number().positive().optional(),
  wholesaleSalePrice: z.number().positive().optional(),
  cost: z.number().positive().optional(),
  minQuantityWholesale: z.number().int().positive().optional(),
  wholesaleDiscountPercent: z.number().min(0).max(100).optional(),
  priceValidUntil: z.string().optional(),
  
  // Physical attributes
  weight: z.number().positive().optional(),
  dimensions: z.string().optional(),
  
  // Plant-specific attributes
  plantType: z.enum(['TREE', 'SHRUB', 'PERENNIAL', 'ANNUAL', 'VEGETABLE', 'HERB', 'GRASS', 'SUCCULENT', 'OTHER']).optional(),
  sunRequirement: z.enum(['FULL_SUN', 'PARTIAL_SUN', 'PARTIAL_SHADE', 'SHADE']).optional(),
  waterRequirement: z.enum(['LOW', 'MODERATE', 'HIGH']).optional(),
  soilType: z.string().optional(),
  hardinessZone: z.string().optional(),
  bloomTime: z.string().optional(),
  matureSize: z.string().optional(),
  plantSpacing: z.string().optional(),
  plantDepth: z.string().optional(),
  
  // Care instructions
  careInstructions: z.string().optional(),
  fertilizingInstructions: z.string().optional(),
  pruningInstructions: z.string().optional(),
  winterCare: z.string().optional(),
  
  // Supplier relationship
  supplierId: z.string().optional(),
  
  // Status
  isActive: z.boolean().default(true),
  tags: z.array(z.string()).optional(),
  // Species mapping (optional on create)
  scientificName: z.string().optional(),
  commonNames: z.array(z.string()).optional(),
  sizeLabel: z.string().optional(),
});

/**
 * GET /api/admin/products
 * 
 * Retrieves all products for admin management
 * Only accessible by ADMIN and INVENTORY_MANAGER roles
 */
export async function GET(request: NextRequest) {
  try {
    const { error } = await requireAny(['manage_inventory', 'view_inventory']);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const search = searchParams.get('search');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '1000');

    // Build where clause
    const where: any = {};
    
    if (category && category !== 'all') {
      where.categoryId = category;
    }
    
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { shortDescription: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [products, total] = await Promise.all([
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
              supplierType: true
            }
          },
          images: {
            select: {
              url: true,
              alt: true,
              isPrimary: true
            }
          },
          tags: {
            select: {
              tag: true,
            },
          },
          inventory: {
            select: {
              quantity: true,
              reservedQuantity: true,
              location: true,
            },
          },
        },
        orderBy: [
          { updatedAt: 'desc' },
          { name: 'asc' }
        ],
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.product.count({ where })
    ]);

    // Transform products for admin response
    const transformedProducts = products.map(product => ({
      ...product,
      // Calculate available quantity
      availableQuantity: product.inventory.reduce(
        (total, inv) => total + inv.quantity - inv.reservedQuantity,
        0
      ),
      // Transform tags to simple array
      tags: product.tags.map(t => t.tag),
      // Get primary image
      primaryImage: product.images.find(img => img.isPrimary) || product.images[0] || null,
    }));

    return NextResponse.json({
      products: transformedProducts,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
    
  } catch (error) {
    console.error('Products API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch products' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/products
 * 
 * Creates a new product
 * Only accessible by ADMIN and INVENTORY_MANAGER roles
 */
export async function POST(request: NextRequest) {
  try {
    const { session, error } = await requireAny(['manage_inventory']);
    if (error) return error;

    const body = await request.json();

    // Validate input
    const validationResult = CreateProductSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Invalid input',
          details: validationResult.error.issues 
        },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // Check if SKU already exists
    const existingSku = await prisma.product.findUnique({
      where: { sku: data.sku }
    });

    if (existingSku) {
      return NextResponse.json(
        { error: 'SKU already exists' },
        { status: 400 }
      );
    }

    // Check if slug already exists
    const existingSlug = await prisma.product.findUnique({
      where: { slug: data.slug }
    });

    if (existingSlug) {
      return NextResponse.json(
        { error: 'Slug already exists' },
        { status: 400 }
      );
    }

    // Validate business rules
    if (data.retailSalePrice && data.retailSalePrice >= data.retailPrice) {
      return NextResponse.json(
        { error: 'Sale price must be less than retail price' },
        { status: 400 }
      );
    }

    if (data.wholesaleSalePrice && data.wholesalePrice && data.wholesaleSalePrice >= data.wholesalePrice) {
      return NextResponse.json(
        { error: 'Wholesale sale price must be less than wholesale price' },
        { status: 400 }
      );
    }

    if (data.wholesalePrice && data.wholesaleDiscountPercent) {
      return NextResponse.json(
        { error: 'Cannot set both wholesale price and discount percentage' },
        { status: 400 }
      );
    }

    // Prepare data for database
    const productData: any = {
      ...data,
      // Set legacy price field for backward compatibility
      price: data.retailPrice,
      // Convert date string to Date object if provided
      priceValidUntil: data.priceValidUntil ? new Date(data.priceValidUntil) : null,
      // Handle tags array
      tags: data.tags || [],
      sizeLabel: data.sizeLabel || undefined,
    };

    // Create the product
    const product = await prisma.product.create({
      data: productData,
      include: {
        images: true
      }
    });

    // Create species mapping if provided
    if (data.scientificName || (data.commonNames && data.commonNames.length)) {
      await prisma.plantSpeciesMapping.upsert({
        where: {
          // one mapping per product; allow nullable variantId
          scientificName_productId_variantId: {
            scientificName: data.scientificName || 'UNKNOWN',
            productId: product.id,
            variantId: '',
          }
        },
        update: {
          scientificName: data.scientificName || 'UNKNOWN',
          commonNames: data.commonNames || [],
        },
        create: {
          scientificName: data.scientificName || 'UNKNOWN',
          commonNames: data.commonNames || [],
          productId: product.id,
          confidence: 0.8, // Default confidence score
        }
      });
    }

    // Log the creation for audit purposes
    console.log(`Product created by user ${session.user.id}:`, {
      productId: product.id,
      name: product.name,
      sku: product.sku
    });

    return NextResponse.json({
      success: true,
      product,
      message: 'Product created successfully'
    });
    
  } catch (error) {
    console.error('Product creation error:', error);
    return NextResponse.json(
      { error: 'Failed to create product' },
      { status: 500 }
    );
  }
}
