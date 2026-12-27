import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';

/**
 * PUT /api/products/[id]/images/[imageId]/primary
 * Set an image as the primary image for a product
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string; imageId: string } }
) {
  try {
    const { error } = await requireAny(['manage_inventory', 'add_products']);
    if (error) return error;

    const { id, imageId } = params;

    // Verify product exists
    const product = await prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    // Verify image exists and belongs to product
    const image = await prisma.productImage.findUnique({
      where: { id: imageId },
    });

    if (!image || image.productId !== id) {
      return NextResponse.json(
        { error: 'Image not found' },
        { status: 404 }
      );
    }

    // Unset all primary images for this product
    await prisma.productImage.updateMany({
      where: { productId: id, isPrimary: true },
      data: { isPrimary: false },
    });

    // Set the selected image as primary
    const updatedImage = await prisma.productImage.update({
      where: { id: imageId },
      data: { isPrimary: true },
    });

    return NextResponse.json({
      message: 'Primary image updated',
      image: updatedImage,
    });
  } catch (error) {
    console.error('Error updating primary image:', error);
    return NextResponse.json(
      { error: 'Failed to update primary image' },
      { status: 500 }
    );
  }
}

