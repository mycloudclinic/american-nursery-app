import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Validation schema for creating orders
const createOrderSchema = z.object({
  items: z.array(z.object({
    productId: z.string(),
    variantId: z.string().optional(),
    quantity: z.number().int().positive(),
    unitPrice: z.number().positive(),
    productName: z.string(),
    productSku: z.string(),
  })).min(1),
  shippingAddressId: z.string().optional(),
  billingAddressId: z.string().optional(),
  customerNotes: z.string().optional(),
  paymentMethod: z.enum(['CASH', 'CREDIT_CARD', 'DEBIT_CARD', 'CHECK']).optional(),
  shippingMethod: z.string().optional(),
  deliveryDate: z.string().optional(),
  deliveryInstructions: z.string().optional(),
});

/**
 * GET /api/orders
 * Get user's orders
 */
export async function GET(request: NextRequest) {
  try {
    const { session, error } = await requireUser();
    if (error) return error;

    const orders = await prisma.order.findMany({
      where: { userId: session.user.id },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                images: {
                  where: { isPrimary: true },
                  take: 1,
                },
              },
            },
          },
        },
        shippingAddress: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(orders);
  } catch (error) {
    console.error('Error fetching orders:', error);
    return NextResponse.json(
      { error: 'Failed to fetch orders' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/orders
 * Create a new order from cart
 */
export async function POST(request: NextRequest) {
  try {
    const { session, error } = await requireUser();
    if (error) return error;

    const body = await request.json();
    const validationResult = createOrderSchema.safeParse(body);
    
    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // Calculate totals
    const subtotal = data.items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
    const taxAmount = subtotal * 0.07; // 7% tax rate
    
    // Calculate shipping based on method
    let shippingAmount = 0;
    if (data.shippingMethod === 'STANDARD') {
      shippingAmount = subtotal >= 50 ? 0 : 10;
    } else if (data.shippingMethod === 'EXPRESS') {
      shippingAmount = 25;
    } else if (data.shippingMethod === 'LOCAL_DELIVERY') {
      shippingAmount = 15;
    } else if (data.shippingMethod === 'PICKUP') {
      shippingAmount = 0;
    }
    
    const total = subtotal + taxAmount + shippingAmount;

    // Determine order type based on user role
    const orderType = (session.user as any).role === 'WHOLESALE_CUSTOMER' ? 'WHOLESALE' : 'RETAIL';

    // Generate order number (format: ORD-YYYYMMDD-XXXX)
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
    const count = await prisma.order.count({
      where: {
        createdAt: {
          gte: new Date(today.setHours(0, 0, 0, 0)),
        },
      },
    });
    const orderNumber = `ORD-${dateStr}-${String(count + 1).padStart(4, '0')}`;

    // Create order with items
    const order = await prisma.order.create({
      data: {
        orderNumber,
        userId: session.user.id,
        type: orderType,
        source: 'ONLINE',
        subtotal,
        taxAmount,
        shippingAmount,
        total,
        shippingAddressId: data.shippingAddressId,
        billingAddressId: data.billingAddressId,
        customerNotes: data.customerNotes,
        paymentMethod: data.paymentMethod,
        shippingMethod: data.shippingMethod,
        estimatedDelivery: data.deliveryDate ? new Date(data.deliveryDate) : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        items: {
          create: data.items.map(item => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: item.quantity * item.unitPrice,
            productName: item.productName,
            productSku: item.productSku,
          })),
        },
        // Create delivery record if LOCAL_DELIVERY selected
        ...(data.shippingMethod === 'LOCAL_DELIVERY' && {
          delivery: {
            create: {
              status: 'PENDING',
              scheduledDate: data.deliveryDate ? new Date(data.deliveryDate) : null,
              deliveryInstructions: data.deliveryInstructions,
            },
          },
        }),
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        delivery: true,
      },
    });

    // Reserve inventory for ordered items
    for (const item of data.items) {
      const inventoryItem = await prisma.inventoryItem.findFirst({
        where: {
          productId: item.productId,
          variantId: item.variantId || null,
        },
      });

      if (inventoryItem) {
        await prisma.inventoryItem.update({
          where: { id: inventoryItem.id },
          data: {
            reservedQuantity: inventoryItem.reservedQuantity + item.quantity,
          },
        });

        // Create inventory movement
        await prisma.inventoryMovement.create({
          data: {
            inventoryItemId: inventoryItem.id,
            type: 'OUT',
            quantity: item.quantity,
            reason: `Reserved for order ${orderNumber}`,
            referenceId: order.id,
            referenceType: 'ORDER',
            createdById: session.user.id,
          },
        });
      }
    }

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    console.error('Error creating order:', error);
    return NextResponse.json(
      { error: 'Failed to create order' },
      { status: 500 }
    );
  }
}

