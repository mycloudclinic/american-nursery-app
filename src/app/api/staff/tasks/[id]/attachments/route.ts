import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { uploadImage } from '@/lib/cloudinary';

/**
 * POST /api/staff/tasks/[id]/attachments
 * Upload attachments to a task
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { session, error } = await requireUser();
    if (error) return error;

    const { id } = params;
    const formData = await request.formData();
    const files = formData.getAll('files') as File[];
    const attachmentType = formData.get('type') as string; // 'assignment' or 'completion'

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: 'No files provided' },
        { status: 400 }
      );
    }

    // Verify task exists
    const task = await prisma.task.findUnique({
      where: { id },
    });

    if (!task) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      );
    }

    // Verify user can attach to this task
    const isStaff = ['MANAGER', 'ADMIN'].includes((session.user as any).role);
    const isAssignee = task.assignedTo === session.user.id;
    
    if (!isStaff && !isAssignee) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      );
    }

    // Upload files to Cloudinary
    const uploadedFiles = await Promise.all(
      files.map(async (file) => {
        const buffer = Buffer.from(await file.arrayBuffer());
        
        // Determine folder based on file type
        const isImage = file.type.startsWith('image/');
        const isVideo = file.type.startsWith('video/');
        const folder = isVideo 
          ? `garden-center/tasks/${id}/videos`
          : `garden-center/tasks/${id}`;

        let result;
        
        if (isImage || isVideo) {
          // Upload media to Cloudinary
          result = await uploadImage(buffer, {
            folder,
            transformation: isVideo ? {} : {
              quality: 85,
              width: 1200,
              crop: 'limit'
            },
          });

          return {
            url: result.url,
            publicId: result.publicId,
            type: isVideo ? 'video' : 'image',
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type,
            uploadedBy: session.user.id,
            uploadedAt: new Date().toISOString(),
            attachmentType,
          };
        } else {
          // For non-media files, we'll use Cloudinary's raw upload
          const rawUpload = await uploadImage(buffer, {
            folder: `garden-center/tasks/${id}/files`,
          });

          return {
            url: rawUpload.url,
            publicId: rawUpload.publicId,
            type: 'file',
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type,
            uploadedBy: session.user.id,
            uploadedAt: new Date().toISOString(),
            attachmentType,
          };
        }
      })
    );

    // Get existing attachments
    let existingAttachments = [];
    try {
      if (task.attachments) {
        existingAttachments = JSON.parse(task.attachments);
      }
    } catch (e) {
      existingAttachments = [];
    }

    // Add new attachments
    const allAttachments = [...existingAttachments, ...uploadedFiles];

    // Update task with new attachments
    const updatedTask = await prisma.task.update({
      where: { id },
      data: {
        attachments: JSON.stringify(allAttachments),
      },
    });

    return NextResponse.json({
      message: 'Files uploaded successfully',
      attachments: uploadedFiles,
      totalAttachments: allAttachments.length,
    });
  } catch (error) {
    console.error('Error uploading attachments:', error);
    return NextResponse.json(
      { error: 'Failed to upload attachments' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/staff/tasks/[id]/attachments
 * Get all attachments for a task
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { session, error } = await requireUser();
    if (error) return error;

    const task = await prisma.task.findUnique({
      where: { id: params.id },
    });

    if (!task) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      );
    }

    let attachments = [];
    try {
      if (task.attachments) {
        attachments = JSON.parse(task.attachments);
      }
    } catch (e) {
      attachments = [];
    }

    return NextResponse.json({ attachments });
  } catch (error) {
    console.error('Error fetching attachments:', error);
    return NextResponse.json(
      { error: 'Failed to fetch attachments' },
      { status: 500 }
    );
  }
}

