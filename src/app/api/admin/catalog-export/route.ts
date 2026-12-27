import { NextRequest, NextResponse } from 'next/server';
import { requireRoleIn } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/admin/catalog-export
 * Returns all products with supplier, category, and inventory data.
 * Supports filtering by vendor, year, category, status.
 */
export async function GET(request: NextRequest) {
  try {
    const { error } = await requireRoleIn([
      'ADMIN', 'MANAGER', 'ORDERING_MANAGER', 'INVENTORY_MANAGER',
    ]);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const vendor = searchParams.get('vendor');
    const year = searchParams.get('year');
    const category = searchParams.get('category');
    const status = searchParams.get('status');

    // Build where clause from filters
    const where: any = {};
    if (vendor) {
      where.supplier = { name: { contains: vendor, mode: 'insensitive' } };
    }
    if (year) {
      const y = parseInt(year);
      where.createdAt = {
        gte: new Date(`${y}-01-01`),
        lt: new Date(`${y + 1}-01-01`),
      };
    }
    if (category) {
      where.category = { name: { contains: category, mode: 'insensitive' } };
    }
    if (status) {
      where.status = status;
    }

    const products = await prisma.product.findMany({
      where,
      include: {
        supplier: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        inventory: {
          select: { quantity: true, unitCost: true, lastRestockedAt: true },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Collect unique filter options for the UI
    const allSuppliers = await prisma.supplier.findMany({
      where: { isActive: true },
      select: { name: true },
      orderBy: { name: 'asc' },
    });

    const allCategories = await prisma.category.findMany({
      where: { isActive: true },
      select: { name: true },
      orderBy: { name: 'asc' },
    });

    // Distinct years from product creation dates
    const earliestProduct = await prisma.product.findFirst({ orderBy: { createdAt: 'asc' }, select: { createdAt: true } });
    const startYear = earliestProduct ? earliestProduct.createdAt.getFullYear() : new Date().getFullYear();
    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: currentYear - startYear + 1 }, (_, i) => startYear + i).reverse();

    // Transform for the client
    const catalog = products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      description: p.description,
      sizeLabel: p.sizeLabel,
      retailPrice: Number(p.retailPrice),
      wholesalePrice: p.wholesalePrice ? Number(p.wholesalePrice) : null,
      cost: p.cost ? Number(p.cost) : null,
      status: p.status,
      plantType: p.plantType,
      vendor: p.supplier?.name || '–',
      category: p.category.name,
      stockQty: p.inventory[0]?.quantity ?? 0,
      unitCost: p.inventory[0]?.unitCost ? Number(p.inventory[0].unitCost) : null,
      lastRestocked: p.inventory[0]?.lastRestockedAt?.toISOString() || null,
      createdAt: p.createdAt.toISOString(),
      year: p.createdAt.getFullYear(),
    }));

    return NextResponse.json({
      catalog,
      filters: {
        vendors: allSuppliers.map((s) => s.name),
        categories: allCategories.map((c) => c.name),
        years,
        statuses: ['DRAFT', 'PUBLISHED', 'ARCHIVED', 'OUT_OF_STOCK'],
      },
    });
  } catch (err) {
    console.error('[Catalog Export] Error:', err);
    return NextResponse.json(
      { error: 'Failed to export catalog', details: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
