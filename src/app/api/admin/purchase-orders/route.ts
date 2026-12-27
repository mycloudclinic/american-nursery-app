import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Validation schema for creating purchase orders
const createPOSchema = z.object({
  supplierId: z.string().min(1, 'Supplier is required'),
  expectedDate: z.string().datetime().optional(),
  paymentTerms: z.number().int().positive().optional(),
  notes: z.string().optional(),
  items: z.array(z.object({
    productId: z.string().min(1),
    variantId: z.string().optional(),
    quantity: z.number().int().positive(),
    unitCost: z.number().positive(),
  })).min(1, 'At least one item is required'),
});

/**
 * GET /api/admin/purchase-orders
 * Get list of purchase orders
 */
export async function GET(request: NextRequest) {
  try {
    const { error } = await requireAny(['view_purchase_orders', 'create_purchase_orders', 'manage_inventory']);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const supplierId = searchParams.get('supplierId');

    const where: any = {};
    if (status) where.status = status;
    if (supplierId) where.supplierId = supplierId;

    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            businessName: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(purchaseOrders);
  } catch (error) {
    console.error('Error fetching purchase orders:', error);
    return NextResponse.json(
      { error: 'Failed to fetch purchase orders' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/purchase-orders
 * Create a new purchase order
 */
export async function POST(request: NextRequest) {
  try {
    const { session, error } = await requireAny(['create_purchase_orders', 'manage_inventory']);
    if (error) return error;

    const body = await request.json();
    const validationResult = createPOSchema.safeParse(body);
    
    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // Calculate totals
    const subtotal = data.items.reduce((sum, item) => {
      return sum + (item.quantity * item.unitCost);
    }, 0);

    const taxAmount = 0; // Can be calculated based on business rules
    const shippingAmount = 0; // Can be calculated based on business rules
    const total = subtotal + taxAmount + shippingAmount;

    // Generate PO number (format: PO-YYYYMMDD-XXXX)
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
    const count = await prisma.purchaseOrder.count({
      where: {
        createdAt: {
          gte: new Date(today.setHours(0, 0, 0, 0)),
        },
      },
    });
    const poNumber = `PO-${dateStr}-${String(count + 1).padStart(4, '0')}`;

    // Create purchase order with items
    const purchaseOrder = await prisma.purchaseOrder.create({
      data: {
        poNumber,
        supplierId: data.supplierId,
        expectedDate: data.expectedDate ? new Date(data.expectedDate) : null,
        subtotal,
        taxAmount,
        shippingAmount,
        total,
        paymentTerms: data.paymentTerms,
        notes: data.notes,
        createdBy: session.user.id,
        items: {
          create: data.items.map(item => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
            unitCost: item.unitCost,
            totalCost: item.quantity * item.unitCost,
          })),
        },
      },
      include: {
        supplier: true,
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(purchaseOrder, { status: 201 });
  } catch (error) {
    console.error('Error creating purchase order:', error);
    return NextResponse.json(
      { error: 'Failed to create purchase order' },
      { status: 500 }
    );
  }
}

