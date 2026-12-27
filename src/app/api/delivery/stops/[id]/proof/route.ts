import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAny } from '@/lib/auth/guard';
import { uploadImage } from '@/lib/cloudinary';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error } = await requireAny(['view_delivery_orders']);
    if (error) return error;

    const deliveryId = params.id;
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const signature = formData.get('signature') as string | null;

    if (!file && !signature) {
      return NextResponse.json({ error: 'file or signature required' }, { status: 400 });
    }

    let proofPhotoUrl: string | null = null;
    if (file) {
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const upload = await uploadImage(buffer, { folder: 'garden-center/delivery-proof' });
      proofPhotoUrl = upload.url;
    }

    const delivery = await prisma.delivery.update({
      where: { id: deliveryId },
      data: {
        signature: signature || undefined,
        deliveryNotes: proofPhotoUrl ? `Proof photo: ${proofPhotoUrl}` : undefined,
      },
    });

    return NextResponse.json({ success: true, delivery, proofPhotoUrl });
  } catch (err) {
    console.error('Delivery proof upload error:', err);
    return NextResponse.json({ error: 'Failed to upload proof' }, { status: 500 });
  }
}


