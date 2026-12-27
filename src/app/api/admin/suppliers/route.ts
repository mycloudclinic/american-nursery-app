import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/admin/suppliers
 * Get list of suppliers
 */
export async function GET(request: NextRequest) {
  try {
    const { error } = await requireAny(['view_inventory', 'manage_suppliers']);
    if (error) return error;

    const suppliers = await prisma.supplier.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        businessName: true,
        email: true,
        phone: true,
        contactPerson: true,
      },
    });

    return NextResponse.json(suppliers);
  } catch (error) {
    console.error('Error fetching suppliers:', error);
    return NextResponse.json(
      { error: 'Failed to fetch suppliers' },
      { status: 500 }
    );
  }
}

