import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { uploadImage } from '@/lib/cloudinary';

/**
 * POST /api/products/[id]/images
 * Upload images for a product
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error } = await requireAny(['manage_inventory', 'add_products']);
    if (error) return error;

    const { id } = params;
    const formData = await request.formData();
    const files = formData.getAll('images') as File[];

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: 'No images provided' },
        { status: 400 }
      );
    }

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

    // Upload images to Cloudinary
    const uploadedImages = await Promise.all(
      files.map(async (file) => {
        const buffer = Buffer.from(await file.arrayBuffer());
        const result = await uploadImage(buffer, {
          folder: `garden-center/products/${id}`,
        });

        return {
          url: result.url,
          alt: file.name.replace(/\.[^/.]+$/, ''), // Remove extension for alt text
          sortOrder: 0,
          isPrimary: false,
        };
      })
    );

    // Get current image count to set sort order
    const currentImageCount = await prisma.productImage.count({
      where: { productId: id },
    });

    // Set first uploaded image as primary if no primary exists
    const hasPrimary = await prisma.productImage.count({
      where: { productId: id, isPrimary: true },
    });

    // Save images to database
    const savedImages = await Promise.all(
      uploadedImages.map((image, index) =>
        prisma.productImage.create({
          data: {
            productId: id,
            url: image.url,
            alt: image.alt,
            sortOrder: currentImageCount + index,
            isPrimary: hasPrimary === 0 && index === 0,
          },
        })
      )
    );

    return NextResponse.json({
      message: 'Images uploaded successfully',
      images: savedImages,
    });
  } catch (error) {
    console.error('Error uploading images:', error);
    return NextResponse.json(
      { error: 'Failed to upload images' },
      { status: 500 }
    );
  }
}

