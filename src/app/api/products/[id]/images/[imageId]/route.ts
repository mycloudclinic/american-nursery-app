import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { deleteImage } from '@/lib/cloudinary';

/**
 * DELETE /api/products/[id]/images/[imageId]
 * Delete a product image
 */
export async function DELETE(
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

    // Delete from Cloudinary if it's a Cloudinary URL
    try {
      if (image.url.includes('cloudinary.com')) {
        const publicId = image.url.split('/upload/')[1]?.split('.')[0];
        if (publicId) {
          await deleteImage(publicId);
        }
      }
    } catch (cloudinaryError) {
      console.error('Cloudinary delete error:', cloudinaryError);
      // Continue with database deletion even if Cloudinary delete fails
    }

    // Delete from database
    await prisma.productImage.delete({
      where: { id: imageId },
    });

    return NextResponse.json({
      message: 'Image deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting image:', error);
    return NextResponse.json(
      { error: 'Failed to delete image' },
      { status: 500 }
    );
  }
}

