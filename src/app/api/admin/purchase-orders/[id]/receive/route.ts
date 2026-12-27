import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Validation schema for receiving items
const receiveItemsSchema = z.object({
  items: z.array(z.object({
    itemId: z.string(),
    quantityReceived: z.number().int().min(0),
    quantityDamaged: z.number().int().min(0).default(0),
    condition: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'DAMAGED', 'EXPIRED']).default('EXCELLENT'),
    qualityNotes: z.string().optional(),
  })).min(1),
});

/**
 * POST /api/admin/purchase-orders/[id]/receive
 * Receive items from a purchase order and update inventory
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { session, error } = await requireAny(['receive_purchase_orders', 'manage_inventory']);
    if (error) return error;

    const body = await request.json();
    const validationResult = receiveItemsSchema.safeParse(body);
    
    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // Get purchase order
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: params.id },
      include: {
        items: true,
      },
    });

    if (!po) {
      return NextResponse.json(
        { error: 'Purchase order not found' },
        { status: 404 }
      );
    }

    // Update items and inventory in a transaction
    await prisma.$transaction(async (tx) => {
      for (const receivedItem of data.items) {
        const poItem = po.items.find(i => i.id === receivedItem.itemId);
        if (!poItem) continue;

        // Update PO item
        await tx.purchaseOrderItem.update({
          where: { id: receivedItem.itemId },
          data: {
            quantityReceived: poItem.quantityReceived + receivedItem.quantityReceived,
            quantityDamaged: poItem.quantityDamaged + receivedItem.quantityDamaged,
            receivedDate: new Date(),
            condition: receivedItem.condition,
            qualityNotes: receivedItem.qualityNotes,
          },
        });

        // Update or create inventory
        const existingInventory = await tx.inventoryItem.findFirst({
          where: {
            productId: poItem.productId,
            variantId: poItem.variantId,
          },
        });

        if (existingInventory) {
          await tx.inventoryItem.update({
            where: { id: existingInventory.id },
            data: {
              quantity: existingInventory.quantity + receivedItem.quantityReceived,
              lastRestockedAt: new Date(),
            },
          });
        } else {
          await tx.inventoryItem.create({
            data: {
              productId: poItem.productId,
              variantId: poItem.variantId,
              quantity: receivedItem.quantityReceived,
              lastRestockedAt: new Date(),
              unitCost: poItem.unitCost,
              totalValue: poItem.unitCost.toNumber() * receivedItem.quantityReceived,
            },
          });
        }

        // Create inventory movement record
        if (existingInventory) {
          await tx.inventoryMovement.create({
            data: {
              inventoryItemId: existingInventory.id,
              type: 'IN',
              quantity: receivedItem.quantityReceived,
              reason: `Received from PO ${po.poNumber}`,
              referenceId: po.id,
              referenceType: 'PURCHASE_ORDER',
              createdById: session.user.id,
            },
          });
        }
      }

      // Check if all items are fully received
      const allItemsReceived = po.items.every(item => {
        const receivedItem = data.items.find(r => r.itemId === item.id);
        const totalReceived = item.quantityReceived + (receivedItem?.quantityReceived || 0);
        return totalReceived >= item.quantity;
      });

      // Update PO status
      await tx.purchaseOrder.update({
        where: { id: params.id },
        data: {
          status: allItemsReceived ? 'RECEIVED' : 'PARTIALLY_RECEIVED',
          receivedDate: allItemsReceived ? new Date() : null,
          receivedBy: session.user.id,
        },
      });
    });

    // Fetch updated PO
    const updatedPO = await prisma.purchaseOrder.findUnique({
      where: { id: params.id },
      include: {
        supplier: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    return NextResponse.json(updatedPO);
  } catch (error) {
    console.error('Error receiving purchase order:', error);
    return NextResponse.json(
      { error: 'Failed to receive purchase order' },
      { status: 500 }
    );
  }
}

