import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { requireAny } from '@/lib/auth/guard';

const CreateRouteSchema = z.object({
  date: z.string().datetime(),
  driverId: z.string().optional(),
  orderIds: z.array(z.string()).min(1),
});

export async function GET(request: NextRequest) {
  try {
    const { error } = await requireAny(['view_delivery_orders']);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date');
    const driverId = searchParams.get('driverId') || undefined;

    const where: any = {};
    if (date) {
      const start = new Date(date);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      where.createdAt = { gte: start, lt: end };
    }
    if (driverId) where.driverId = driverId;

    const routes = await prisma.delivery.findMany({
      where,
      include: {
        order: {
          select: { id: true, orderNumber: true, shippingAddress: true, user: { select: { name: true, email: true } } },
        },
        driver: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ createdAt: 'desc' }],
    });

    return NextResponse.json({ routes });
  } catch (err) {
    console.error('Delivery routes list error:', err);
    return NextResponse.json({ error: 'Failed to fetch delivery routes' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { error } = await requireAny(['view_delivery_orders']);
    if (error) return error;

    const body = await request.json();
    const { date, driverId, orderIds } = CreateRouteSchema.parse(body);

    // Validate orders
    const orders = await prisma.order.findMany({
      where: { id: { in: orderIds }, status: { in: ['CONFIRMED', 'PROCESSING', 'PACKED'] } },
      select: { id: true },
    });
    if (orders.length !== orderIds.length) {
      return NextResponse.json({ error: 'Some orders are invalid or not ready for delivery' }, { status: 400 });
    }

    // Create deliveries for orders (single-day manifest)
    const created = await prisma.$transaction(async (tx) => {
      const results = [] as any[];
      for (const orderId of orderIds) {
        const delivery = await tx.delivery.upsert({
          where: { orderId },
          update: {
            scheduledDate: new Date(date),
            driverId: driverId || null,
            status: 'SCHEDULED',
          },
          create: {
            orderId,
            driverId: driverId || null,
            scheduledDate: new Date(date),
            status: 'SCHEDULED',
          },
        });
        results.push(delivery);
      }
      return results;
    });

    return NextResponse.json({ success: true, deliveries: created }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: err.errors }, { status: 400 });
    }
    console.error('Create delivery routes error:', err);
    return NextResponse.json({ error: 'Failed to create delivery routes' }, { status: 500 });
  }
}


