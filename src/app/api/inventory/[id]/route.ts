import { NextRequest, NextResponse } from 'next/server';
import { requireUser, requireAny } from '@/lib/auth/guard';
import { hasPermission } from '@/lib/auth/rbac';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { z } from 'zod';

// Validation schema for updating inventory items
const updateInventorySchema = z.object({
  quantity: z.number().int().min(0, 'Quantity must be non-negative').optional(),
  reservedQuantity: z.number().int().min(0, 'Reserved quantity must be non-negative').optional(),
  reorderLevel: z.number().int().min(0).optional(),
  reorderQuantity: z.number().int().min(1).optional(),
  location: z.string().optional().nullable(),
  zone: z.string().optional().nullable(),
  supplierId: z.string().optional().nullable(),
  supplierSku: z.string().optional().nullable(),
  unitCost: z.number().positive().optional().nullable(),
  condition: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'DAMAGED', 'EXPIRED']).optional(),
  expirationDate: z.string().datetime().optional().nullable(),
  lotNumber: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
  
  // Plant lifecycle data
  lifecycle: z.object({
    healthStatus: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'CRITICAL', 'NEEDS_ATTENTION']).optional(),
    alertThreshold: z.number().int().min(1).optional(),
    careNotes: z.string().optional().nullable(),
    needsAttention: z.boolean().optional(),
    markedForSale: z.boolean().optional(),
    lastWatered: z.string().datetime().optional().nullable(),
    lastFertilized: z.string().datetime().optional().nullable(),
    lastTrimmed: z.string().datetime().optional().nullable(),
  }).optional(),
});

/**
 * GET /api/inventory/[id]
 * Get a specific inventory item by ID
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error } = await requireAny(['view_inventory', 'manage_inventory']);
    if (error) return error;

    const { id } = params;

    // Get inventory item with all relations
    const inventoryItem = await prisma.inventoryItem.findUnique({
      where: { id },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            sku: true,
            plantType: true,
            price: true,
            wholesalePrice: true,
            images: {
              where: { isPrimary: true },
              take: 1,
            },
          },
        },
        variant: {
          select: {
            id: true,
            name: true,
            sku: true,
            price: true,
          },
        },
        supplier: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            contactPerson: true,
          },
        },
        lifecycle: true,
        manager: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        movements: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            type: true,
            quantity: true,
            reason: true,
            createdAt: true,
            createdById: true,
          },
        },
      },
    });

    if (!inventoryItem) {
      return NextResponse.json(
        { error: 'Inventory item not found' },
        { status: 404 }
      );
    }

    // Transform the response
    const availableQuantity = inventoryItem.quantity - inventoryItem.reservedQuantity;
    const isLowStock = inventoryItem.quantity <= inventoryItem.reorderLevel;
    
    // Calculate days in yard from lifecycle or creation date
    const daysInYard = inventoryItem.lifecycle?.daysInYard || 
      Math.floor((new Date().getTime() - inventoryItem.createdAt.getTime()) / (1000 * 60 * 60 * 24));

    const transformedItem = {
      id: inventoryItem.id,
      quantity: inventoryItem.quantity,
      reservedQuantity: inventoryItem.reservedQuantity,
      availableQuantity,
      reorderLevel: inventoryItem.reorderLevel,
      reorderQuantity: inventoryItem.reorderQuantity,
      isLowStock,
      location: inventoryItem.location,
      zone: inventoryItem.zone,
      condition: inventoryItem.condition,
      unitCost: inventoryItem.unitCost,
      totalValue: inventoryItem.totalValue,
      expirationDate: inventoryItem.expirationDate,
      lotNumber: inventoryItem.lotNumber,
      notes: inventoryItem.notes,
      isActive: inventoryItem.isActive,
      
      // Plant lifecycle information
      lifecycle: inventoryItem.lifecycle ? {
        id: inventoryItem.lifecycle.id,
        daysInYard: inventoryItem.lifecycle.daysInYard,
        healthStatus: inventoryItem.lifecycle.healthStatus,
        isAlive: inventoryItem.lifecycle.isAlive,
        needsAttention: inventoryItem.lifecycle.needsAttention,
        markedForSale: inventoryItem.lifecycle.markedForSale,
        lastInspection: inventoryItem.lifecycle.lastInspection,
        nextInspection: inventoryItem.lifecycle.nextInspection,
        lastWatered: inventoryItem.lifecycle.lastWatered,
        lastFertilized: inventoryItem.lifecycle.lastFertilized,
        lastTrimmed: inventoryItem.lifecycle.lastTrimmed,
        careNotes: inventoryItem.lifecycle.careNotes,
        alertThreshold: inventoryItem.lifecycle.alertThreshold,
        deathDate: inventoryItem.lifecycle.deathDate,
        deathReason: inventoryItem.lifecycle.deathReason,
        mortalityNotes: inventoryItem.lifecycle.mortalityNotes,
      } : {
        daysInYard,
        healthStatus: 'EXCELLENT',
        isAlive: true,
        needsAttention: false,
        markedForSale: false,
      },
      
      // Relations
      product: inventoryItem.product,
      variant: inventoryItem.variant,
      supplier: inventoryItem.supplier,
      manager: inventoryItem.manager,
      recentMovements: inventoryItem.movements,
      
      // Timestamps
      lastRestockedAt: inventoryItem.lastRestockedAt,
      nextRestockDate: inventoryItem.nextRestockDate,
      createdAt: inventoryItem.createdAt,
      updatedAt: inventoryItem.updatedAt,
    };

    return NextResponse.json(transformedItem);

  } catch (error) {
    console.error('Error fetching inventory item:', error);
    return NextResponse.json(
      { error: 'Failed to fetch inventory item' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/inventory/[id]
 * Update a specific inventory item
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { session, error } = await requireUser();
    if (error) return error;
    const role = session.user.role as any;
    const canManage = hasPermission(role, 'manage_inventory');
    const canCareOnly = hasPermission(role, 'view_inventory');
    if (!canManage && !canCareOnly) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = params;
    const body = await request.json();
    const updateData = updateInventorySchema.parse(body);

    // Check if inventory item exists
    const existingItem = await prisma.inventoryItem.findUnique({
      where: { id },
      include: {
        product: {
          select: {
            plantType: true,
          },
        },
        lifecycle: true,
      },
    });

    if (!existingItem) {
      return NextResponse.json(
        { error: 'Inventory item not found' },
        { status: 404 }
      );
    }

    // Verify supplier exists if being updated
    if (updateData.supplierId) {
      const supplier = await prisma.supplier.findUnique({
        where: { id: updateData.supplierId },
      });

      if (!supplier) {
        return NextResponse.json(
          { error: 'Supplier not found' },
          { status: 400 }
        );
      }
    }

    // Calculate new total value if unit cost or quantity changed
    let totalValue = existingItem.totalValue;
    if (updateData.unitCost !== undefined || updateData.quantity !== undefined) {
      const newUnitCost = updateData.unitCost ?? existingItem.unitCost;
      const newQuantity = updateData.quantity ?? existingItem.quantity;
      totalValue = newUnitCost && newQuantity ? new Prisma.Decimal(Number(newUnitCost) * Number(newQuantity)) : null;
    }

    // Update inventory item and lifecycle in a transaction
    const lifecycleOnlyUpdate = !canManage;
    const result = await prisma.$transaction(async (tx) => {
      // Prepare inventory update data
      const inventoryUpdateData = lifecycleOnlyUpdate
        ? { totalValue: existingItem.totalValue }
        : {
            ...updateData,
            lifecycle: undefined, // Remove lifecycle from main data
            totalValue,
          };

      // Update inventory item
      const updatedItem = await tx.inventoryItem.update({
        where: { id },
        data: inventoryUpdateData,
        include: {
          product: {
            select: {
              id: true,
              name: true,
              plantType: true,
            },
          },
        },
      });

      // Update plant lifecycle if it exists and lifecycle data is provided
      if (existingItem.lifecycle && updateData.lifecycle) {
        await tx.plantLifecycle.update({
          where: { inventoryItemId: id },
          data: {
            ...updateData.lifecycle,
            // Update days in yard if needed
            daysInYard: existingItem.lifecycle.receivedDate 
              ? Math.floor((new Date().getTime() - existingItem.lifecycle.receivedDate.getTime()) / (1000 * 60 * 60 * 24))
              : existingItem.lifecycle.daysInYard,
          },
        });
      } else if (!existingItem.lifecycle && updateData.lifecycle && existingItem.product.plantType) {
        // Create lifecycle if it doesn't exist but lifecycle data is provided
        await tx.plantLifecycle.create({
          data: {
            inventoryItemId: id,
            ...updateData.lifecycle,
            daysInYard: Math.floor((new Date().getTime() - existingItem.createdAt.getTime()) / (1000 * 60 * 60 * 24)),
            receivedDate: existingItem.createdAt,
          },
        });
      }

      // Create inventory movement record for quantity changes
      if (!lifecycleOnlyUpdate && updateData.quantity !== undefined && updateData.quantity !== existingItem.quantity) {
        const quantityDiff = updateData.quantity - existingItem.quantity;
        await tx.inventoryMovement.create({
          data: {
            inventoryItemId: id,
            type: quantityDiff > 0 ? 'IN' : 'OUT',
            quantity: Math.abs(quantityDiff),
            reason: quantityDiff > 0 ? 'Stock adjustment - increase' : 'Stock adjustment - decrease',
            createdById: session.user.id,
          },
        });
      }

      return updatedItem;
    });

    return NextResponse.json({
      message: 'Inventory item updated successfully',
      inventoryItem: result,
    });

  } catch (error) {
    console.error('Error updating inventory item:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid update data', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to update inventory item' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/inventory/[id]
 * Soft delete an inventory item (mark as inactive)
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error } = await requireAny(['manage_inventory']);
    if (error) return error;

    const { id } = params;

    // Check if inventory item exists
    const existingItem = await prisma.inventoryItem.findUnique({
      where: { id },
    });

    if (!existingItem) {
      return NextResponse.json(
        { error: 'Inventory item not found' },
        { status: 404 }
      );
    }

    // Soft delete - mark as inactive
    await prisma.inventoryItem.update({
      where: { id },
      data: {
        isActive: false,
      },
    });

    return NextResponse.json({
      message: 'Inventory item deleted successfully',
    });

  } catch (error) {
    console.error('Error deleting inventory item:', error);
    return NextResponse.json(
      { error: 'Failed to delete inventory item' },
      { status: 500 }
    );
  }
}
