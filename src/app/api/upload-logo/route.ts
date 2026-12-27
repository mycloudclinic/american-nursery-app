import { NextRequest, NextResponse } from 'next/server';
import { uploadImage } from '@/lib/cloudinary';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('logo') as File;
    
    if (!file) {
      return NextResponse.json(
        { success: false, message: 'No file provided' },
        { status: 400 }
      );
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Upload to Cloudinary
    const result = await uploadImage(buffer, {
      folder: 'logos',
      public_id: 'twinbrook-farms-logo',
      transformation: {
        quality: 90,
        width: 400,
        crop: 'limit'
      }
    });

    return NextResponse.json({
      success: true,
      message: 'Logo uploaded successfully',
      data: result
    });

  } catch (error) {
    console.error('Logo upload error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to upload logo' },
      { status: 500 }
    );
  }
}
