import { NextRequest, NextResponse } from 'next/server';
import { requireAny, requireRoleIn } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Validation schema for supplier updates
const UpdateSupplierSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').optional(),
  businessName: z.string().optional(),
  contactPerson: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional(),
  website: z.string().url().optional().or(z.literal('')),
  
  // Address
  street1: z.string().optional(),
  street2: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  country: z.string().optional(),
  
  // Business details
  taxId: z.string().optional(),
  businessLicense: z.string().optional(),
  supplierType: z.enum(['WHOLESALE_NURSERY', 'LOCAL_GROWER', 'SEED_COMPANY', 'EQUIPMENT_SUPPLIER', 'SPECIALTY_GROWER', 'IMPORT_DISTRIBUTOR', 'ORGANIC_GROWER', 'NATIVE_PLANT_GROWER']).optional(),
  paymentTerms: z.number().int().positive().optional(),
  leadTime: z.number().int().positive().optional(),
  minimumOrder: z.number().positive().optional(),
  creditLimit: z.number().positive().optional(),
  
  // Status and tracking
  isActive: z.boolean().optional(),
  isPreferred: z.boolean().optional(),
  rating: z.number().min(0).max(5).optional(),
  notes: z.string().optional(),
});

/**
 * GET /api/admin/suppliers/[id]
 * 
 * Get a specific supplier by ID with detailed information
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error } = await requireAny(['manage_suppliers', 'view_inventory']);
    if (error) return error;

    const supplierId = params.id;

    const supplier = await prisma.supplier.findUnique({
      where: { id: supplierId },
      include: {
        accountManager: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        products: {
          select: {
            id: true,
            name: true,
            sku: true,
            retailPrice: true,
            isActive: true
          },
          take: 10 // Limit for performance
        },
        inventory: {
          select: {
            id: true,
            quantity: true,
            location: true,
            productId: true,
            variantId: true,
            product: {
              select: {
                name: true,
                sku: true
              }
            },
            variant: {
              select: {
                id: true,
                name: true,
                sku: true
              }
            }
          },
          take: 25 // show more to capture variant options
        },
        purchaseOrders: {
          select: {
            id: true,
            poNumber: true,
            total: true,
            status: true,
            orderDate: true
          },
          take: 10, // Limit for performance
          orderBy: {
            orderDate: 'desc'
          }
        },
        _count: {
          select: {
            products: true,
            inventory: true,
            purchaseOrders: true
          }
        }
      }
    });

    if (!supplier) {
      return NextResponse.json(
        { error: 'Supplier not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(supplier);
    
  } catch (error) {
    console.error('Supplier get error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch supplier' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/suppliers/[id]
 * 
 * Updates a specific supplier
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { session, error } = await requireAny(['manage_suppliers']);
    if (error) return error;

    const supplierId = params.id;
    const body = await request.json();

    // Validate input
    const validationResult = UpdateSupplierSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Invalid input',
          details: validationResult.error.issues 
        },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // Check if supplier exists
    const existingSupplier = await prisma.supplier.findUnique({
      where: { id: supplierId }
    });

    if (!existingSupplier) {
      return NextResponse.json(
        { error: 'Supplier not found' },
        { status: 404 }
      );
    }

    // Check for duplicate name (if changing)
    if (data.name && data.name !== existingSupplier.name) {
      const duplicateName = await prisma.supplier.findFirst({
        where: { 
          name: { equals: data.name, mode: 'insensitive' },
          NOT: { id: supplierId }
        }
      });

      if (duplicateName) {
        return NextResponse.json(
          { error: 'Supplier with this name already exists' },
          { status: 400 }
        );
      }
    }

    // Prepare update data
    const updateData: any = {
      ...data,
      updatedAt: new Date(),
      // Clean up empty strings
      email: data.email || null,
      website: data.website || null,
      businessName: data.businessName || null,
      contactPerson: data.contactPerson || null,
      phone: data.phone || null,
      street1: data.street1 || null,
      street2: data.street2 || null,
      city: data.city || null,
      state: data.state || null,
      zipCode: data.zipCode || null,
      taxId: data.taxId || null,
      businessLicense: data.businessLicense || null,
      notes: data.notes || null,
    };

    // Update the supplier
    const updatedSupplier = await prisma.supplier.update({
      where: { id: supplierId },
      data: updateData,
      include: {
        accountManager: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        _count: {
          select: {
            products: true,
            inventory: true,
            purchaseOrders: true
          }
        }
      }
    });

    // Log the update for audit purposes
    console.log(`Supplier updated by user ${session.user.id}:`, {
      supplierId,
      changes: Object.keys(data)
    });

    return NextResponse.json({
      success: true,
      supplier: updatedSupplier,
      message: 'Supplier updated successfully'
    });
    
  } catch (error) {
    console.error('Supplier update error:', error);
    return NextResponse.json(
      { error: 'Failed to update supplier' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/suppliers/[id]
 * 
 * Deletes a specific supplier
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error, session } = await requireRoleIn(['ADMIN']);
    if (error) return error;

    const supplierId = params.id;

    // Check if supplier exists
    const existingSupplier = await prisma.supplier.findUnique({
      where: { id: supplierId },
      include: {
        products: true,
        inventory: true,
        purchaseOrders: true
      }
    });

    if (!existingSupplier) {
      return NextResponse.json(
        { error: 'Supplier not found' },
        { status: 404 }
      );
    }

    // Check if supplier has dependencies
    if (existingSupplier.products.length > 0) {
      return NextResponse.json(
        { error: 'Cannot delete supplier with associated products. Remove products first or deactivate supplier.' },
        { status: 400 }
      );
    }

    if (existingSupplier.inventory.length > 0) {
      return NextResponse.json(
        { error: 'Cannot delete supplier with inventory items. Transfer inventory first or deactivate supplier.' },
        { status: 400 }
      );
    }

    if (existingSupplier.purchaseOrders.length > 0) {
      return NextResponse.json(
        { error: 'Cannot delete supplier with purchase order history. Consider deactivating instead.' },
        { status: 400 }
      );
    }

    // Delete the supplier
    await prisma.supplier.delete({
      where: { id: supplierId }
    });

    // Log the deletion for audit purposes
    console.log(`Supplier deleted by user ${session.user.id}:`, {
      supplierId,
      name: existingSupplier.name,
      type: existingSupplier.supplierType
    });

    return NextResponse.json({
      success: true,
      message: 'Supplier deleted successfully'
    });
    
  } catch (error) {
    console.error('Supplier deletion error:', error);
    return NextResponse.json(
      { error: 'Failed to delete supplier' },
      { status: 500 }
    );
  }
}
