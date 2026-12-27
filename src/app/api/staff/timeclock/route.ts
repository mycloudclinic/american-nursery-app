import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const checkInSchema = z.object({
  workArea: z.enum([
    'BACK_YARD', 'FRONT_YARD', 'REGISTER', 'DELIVERY', 
    'FORKLIFT', 'ACCOUNTING', 'CUSTOMER_SERVICE', 'GREENHOUSE',
    'LOADING_DOCK', 'OFFICE'
  ]),
  notes: z.string().optional(),
});

/**
 * GET /api/staff/timeclock
 * Get current user's active time card
 */
export async function GET(request: NextRequest) {
  try {
    const { session, error } = await requireUser();
    if (error) return error;

    // Get active time card (not checked out)
    const activeTimeCard = await prisma.timeCard.findFirst({
      where: {
        employeeId: session.user.id,
        checkOutTime: null,
      },
      include: {
        shift: true,
      },
      orderBy: {
        checkInTime: 'desc',
      },
    });

    return NextResponse.json({ timeCard: activeTimeCard });
  } catch (error) {
    console.error('Error fetching time card:', error);
    return NextResponse.json(
      { error: 'Failed to fetch time card' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/staff/timeclock
 * Check in (create new time card)
 */
export async function POST(request: NextRequest) {
  try {
    const { session, error } = await requireUser();
    if (error) return error;

    const body = await request.json();
    const validationResult = checkInSchema.safeParse(body);
    
    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // Check if already checked in
    const activeTimeCard = await prisma.timeCard.findFirst({
      where: {
        employeeId: session.user.id,
        checkOutTime: null,
      },
    });

    if (activeTimeCard) {
      return NextResponse.json(
        { error: 'Already checked in. Please check out first.' },
        { status: 400 }
      );
    }

    // Find today's scheduled shift
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const shift = await prisma.shift.findFirst({
      where: {
        employeeId: session.user.id,
        date: {
          gte: today,
          lt: tomorrow,
        },
      },
    });

    // Create time card
    const timeCard = await prisma.timeCard.create({
      data: {
        employeeId: session.user.id,
        shiftId: shift?.id,
        checkInTime: new Date(),
        workArea: data.workArea,
        notes: data.notes,
      },
      include: {
        shift: true,
      },
    });

    return NextResponse.json(timeCard, { status: 201 });
  } catch (error) {
    console.error('Error checking in:', error);
    return NextResponse.json(
      { error: 'Failed to check in' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/staff/timeclock
 * Check out (end active time card)
 */
export async function PUT(request: NextRequest) {
  try {
    const { session, error } = await requireUser();
    if (error) return error;

    const body = await request.json();
    const { notes } = body;

    // Find active time card
    const activeTimeCard = await prisma.timeCard.findFirst({
      where: {
        employeeId: session.user.id,
        checkOutTime: null,
      },
    });

    if (!activeTimeCard) {
      return NextResponse.json(
        { error: 'No active check-in found' },
        { status: 400 }
      );
    }

    // Update time card with check out time
    const timeCard = await prisma.timeCard.update({
      where: { id: activeTimeCard.id },
      data: {
        checkOutTime: new Date(),
        notes: notes || activeTimeCard.notes,
      },
      include: {
        shift: true,
      },
    });

    // Calculate hours worked
    const hoursWorked = (timeCard.checkOutTime!.getTime() - timeCard.checkInTime.getTime()) / (1000 * 60 * 60);

    return NextResponse.json({ 
      timeCard, 
      hoursWorked: Math.round(hoursWorked * 100) / 100 
    });
  } catch (error) {
    console.error('Error checking out:', error);
    return NextResponse.json(
      { error: 'Failed to check out' },
      { status: 500 }
    );
  }
}

