import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/inventory
 * Get list of inventory items
 */
export async function GET(request: NextRequest) {
  try {
    // Check permissions
    const { error } = await requireAny(['view_inventory', 'manage_inventory']);
    if (error) return error;

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const location = searchParams.get('location');

    // Build where clause
    const where: any = {
      isActive: true,
    };

    if (search) {
      where.product = {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { sku: { contains: search, mode: 'insensitive' } },
        ],
      };
    }

    if (location) {
      where.location = { contains: location, mode: 'insensitive' };
    }

    // Fetch inventory items
    const inventoryItems = await prisma.inventoryItem.findMany({
      where,
      include: {
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            sku: true,
            images: {
              where: { isPrimary: true },
              take: 1,
              select: {
                url: true,
                alt: true,
              },
            },
          },
        },
      },
      orderBy: [
        { quantity: 'asc' }, // Low stock first
        { product: { name: 'asc' } },
      ],
    });

    return NextResponse.json(inventoryItems);
  } catch (error) {
    console.error('Error fetching inventory:', error);
    return NextResponse.json(
      { error: 'Failed to fetch inventory' },
      { status: 500 }
    );
  }
}

