import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const locationSchema = z.object({
  deliveryId: z.string(),
  latitude: z.number(),
  longitude: z.number(),
});

/**
 * POST /api/delivery/driver-location
 * Update driver's current location for a delivery
 */
export async function POST(request: NextRequest) {
  try {
    const { session, error } = await requireUser();
    if (error) return error;

    const body = await request.json();
    const data = locationSchema.parse(body);

    // Verify user is a driver
    if ((session.user as any).role !== 'DELIVERY_DRIVER' && (session.user as any).role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Only drivers can update location' },
        { status: 403 }
      );
    }

    // Store location in delivery notes (we'll use a JSON field)
    const delivery = await prisma.delivery.update({
      where: { id: data.deliveryId },
      data: {
        deliveryNotes: JSON.stringify({
          lastLocation: {
            latitude: data.latitude,
            longitude: data.longitude,
            timestamp: new Date().toISOString(),
          },
        }),
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({ success: true, delivery });
  } catch (error) {
    console.error('Error updating driver location:', error);
    return NextResponse.json(
      { error: 'Failed to update location' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/delivery/driver-location
 * Get all active driver locations
 */
export async function GET(request: NextRequest) {
  try {
    const { error } = await requireUser();
    if (error) return error;

    // Get all active deliveries with driver locations
    const deliveries = await prisma.delivery.findMany({
      where: {
        status: {
          in: ['SCHEDULED', 'IN_TRANSIT'],
        },
      },
      include: {
        driver: {
          select: {
            id: true,
            name: true,
          },
        },
        order: {
          select: {
            orderNumber: true,
            shippingAddress: true,
            user: {
              select: {
                name: true,
                phone: true,
              },
            },
          },
        },
      },
    });

    // Parse location data from delivery notes
    const locations = deliveries.map(delivery => {
      let location = null;
      try {
        if (delivery.deliveryNotes) {
          const notes = JSON.parse(delivery.deliveryNotes);
          location = notes.lastLocation || null;
        }
      } catch (e) {
        // Invalid JSON, skip
      }

      return {
        deliveryId: delivery.id,
        driverId: delivery.driverId,
        driverName: delivery.driver?.name,
        orderNumber: delivery.order.orderNumber,
        customerName: delivery.order.user.name,
        status: delivery.status,
        scheduledDate: delivery.scheduledDate,
        location,
      };
    }).filter(d => d.location); // Only return deliveries with location data

    return NextResponse.json({ locations });
  } catch (error) {
    console.error('Error fetching driver locations:', error);
    return NextResponse.json(
      { error: 'Failed to fetch locations' },
      { status: 500 }
    );
  }
}

