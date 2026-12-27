import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';

/**
 * DELETE /api/staff/schedule/[id]
 * Delete a shift
 * Requires: manage_users or user_management permission
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Check authentication and authorization
    const { error } = await requireAny(['manage_users', 'user_management']);
    if (error) return error;

    const { id } = params;

    // Check if shift exists
    const existingShift = await prisma.shift.findUnique({
      where: { id },
    });

    if (!existingShift) {
      return NextResponse.json(
        { error: 'Shift not found' },
        { status: 404 }
      );
    }

    // Delete the shift
    await prisma.shift.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: 'Shift deleted successfully',
    });

  } catch (error) {
    console.error('Error deleting shift:', error);
    return NextResponse.json(
      { error: 'Failed to delete shift' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/staff/schedule/[id]
 * Update a shift (for drag-and-drop date changes)
 * Requires: manage_users or user_management permission
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Check authentication and authorization
    const { error } = await requireAny(['manage_users', 'user_management']);
    if (error) return error;

    const { id } = params;
    const body = await request.json();
    const { date, startTime, endTime, workArea, notes } = body;

    // Check if shift exists
    const existingShift = await prisma.shift.findUnique({
      where: { id },
    });

    if (!existingShift) {
      return NextResponse.json(
        { error: 'Shift not found' },
        { status: 404 }
      );
    }

    // Build update data
    const updateData: any = {};

    // Handle timezone properly: if we receive time strings, construct local dates
    if (date) {
      const shiftDate = new Date(date);
      shiftDate.setHours(0, 0, 0, 0);
      updateData.date = shiftDate;
    }
    
    if (startTime) {
      // Check if it's HH:MM format or ISO timestamp
      if (typeof startTime === 'string' && startTime.length === 5) {
        const [hour, minute] = startTime.split(':').map(Number);
        const baseDate = date ? new Date(date) : new Date(existingShift.date);
        baseDate.setHours(hour, minute, 0, 0);
        updateData.startTime = baseDate;
      } else {
        updateData.startTime = new Date(startTime);
      }
    }
    
    if (endTime) {
      // Check if it's HH:MM format or ISO timestamp
      if (typeof endTime === 'string' && endTime.length === 5) {
        const [hour, minute] = endTime.split(':').map(Number);
        const baseDate = date ? new Date(date) : new Date(existingShift.date);
        baseDate.setHours(hour, minute, 0, 0);
        updateData.endTime = baseDate;
      } else {
        updateData.endTime = new Date(endTime);
      }
    }
    
    if (workArea) updateData.workArea = workArea;
    if (notes !== undefined) updateData.notes = notes || null;

    // Update the shift
    const updatedShift = await prisma.shift.update({
      where: { id },
      data: updateData,
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Shift updated successfully',
      shift: updatedShift,
    });

  } catch (error) {
    console.error('Error updating shift:', error);
    return NextResponse.json(
      { error: 'Failed to update shift' },
      { status: 500 }
    );
  }
}

