import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { requireAny } from '@/lib/auth/guard';

const UpdateStatusSchema = z.object({
  status: z.enum(['PENDING', 'SCHEDULED', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'CANCELLED']),
  notes: z.string().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { session, error } = await requireAny(['view_delivery_orders']);
    if (error) return error;

    const stopId = params.id;
    const body = await request.json();
    const { status, notes } = UpdateStatusSchema.parse(body);

    // Delivery table maps one-to-one with order; treat stop id as delivery id
    const delivery = await prisma.delivery.findUnique({ where: { id: stopId }, include: { order: true } });
    if (!delivery) {
      return NextResponse.json({ error: 'Delivery not found' }, { status: 404 });
    }

    const updated = await prisma.delivery.update({
      where: { id: stopId },
      data: {
        status,
        deliveryNotes: notes || delivery.deliveryNotes,
        deliveredAt: status === 'DELIVERED' ? new Date() : delivery.deliveredAt,
        driverId: delivery.driverId || session.user.id,
      },
    });

    return NextResponse.json({ success: true, delivery: updated });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: err.errors }, { status: 400 });
    }
    console.error('Delivery stop status error:', err);
    return NextResponse.json({ error: 'Failed to update delivery status' }, { status: 500 });
  }
}


