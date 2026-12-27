import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Validation schema for creating shifts
// Accept both datetime strings and simple date/time formats
const createShiftSchema = z.object({
  employeeId: z.string(),
  date: z.string(), // YYYY-MM-DD or ISO datetime
  startTime: z.string(), // HH:MM or ISO datetime
  endTime: z.string(), // HH:MM or ISO datetime
  workArea: z.enum([
    'BACK_YARD', 'FRONT_YARD', 'REGISTER', 'DELIVERY', 
    'FORKLIFT', 'ACCOUNTING', 'CUSTOMER_SERVICE', 'GREENHOUSE',
    'LOADING_DOCK', 'OFFICE', 'PLANTING'
  ]),
  notes: z.string().optional(),
  isRecurring: z.boolean().default(false),
  recurringDays: z.array(z.number().min(0).max(6)).optional(), // 0=Sun, 6=Sat
});

/**
 * GET /api/staff/schedule
 * Get shifts for a date range
 */
export async function GET(request: NextRequest) {
  try {
    const { error } = await requireAny(['view_reports', 'manage_users']);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const employeeId = searchParams.get('employeeId');

    const where: any = {};
    
    if (startDate && endDate) {
      where.date = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }

    if (employeeId) {
      where.employeeId = employeeId;
    }

    const shifts = await prisma.shift.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            image: true,
          },
        },
        timeCards: true,
        _count: {
          select: {
            tasks: true,
          },
        },
      },
      orderBy: [
        { date: 'asc' },
        { startTime: 'asc' },
      ],
    });

    return NextResponse.json({ shifts });
  } catch (error) {
    console.error('Error fetching schedule:', error);
    return NextResponse.json(
      { error: 'Failed to fetch schedule' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/staff/schedule
 * Create a new shift
 */
export async function POST(request: NextRequest) {
  try {
    const { session, error } = await requireAny(['manage_users']);
    if (error) return error;

    const body = await request.json();
    const validationResult = createShiftSchema.safeParse(body);
    
    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // Verify employee exists and is staff
    const employee = await prisma.user.findUnique({
      where: { id: data.employeeId },
    });

    if (!employee) {
      return NextResponse.json(
        { error: 'Employee not found' },
        { status: 404 }
      );
    }

    const staffRoles = ['EMPLOYEE', 'MANAGER', 'ADMIN', 'INVENTORY_MANAGER', 
                       'ORDERING_MANAGER', 'ORDER_FULFILLMENT', 'DELIVERY_DRIVER',
                       'CUSTOMER_SERVICE', 'CONTENT_CREATOR', 'WHOLESALE_ACCOUNT_MANAGER'];
    
    if (!staffRoles.includes(employee.role)) {
      return NextResponse.json(
        { error: 'User is not a staff member' },
        { status: 400 }
      );
    }

    // Create shift(s)
    if (data.isRecurring && data.recurringDays && data.recurringDays.length > 0) {
      // Create recurring shifts for next 4 weeks
      const shifts = [];
      const baseDate = new Date(data.date);
      
      // Parse time components
      let startHour: number, startMinute: number, endHour: number, endMinute: number;
      
      if (typeof data.startTime === 'string' && data.startTime.length === 5) {
        [startHour, startMinute] = data.startTime.split(':').map(Number);
        [endHour, endMinute] = data.endTime.split(':').map(Number);
      } else {
        const startDt = new Date(data.startTime);
        const endDt = new Date(data.endTime);
        startHour = startDt.getHours();
        startMinute = startDt.getMinutes();
        endHour = endDt.getHours();
        endMinute = endDt.getMinutes();
      }
      
      for (let week = 0; week < 4; week++) {
        for (const dayOfWeek of data.recurringDays) {
          const shiftDate = new Date(baseDate);
          shiftDate.setDate(baseDate.getDate() + (week * 7) + dayOfWeek);
          shiftDate.setHours(0, 0, 0, 0);
          
          const shiftStart = new Date(shiftDate);
          shiftStart.setHours(startHour, startMinute, 0, 0);
          
          const shiftEnd = new Date(shiftDate);
          shiftEnd.setHours(endHour, endMinute, 0, 0);

          shifts.push({
            employeeId: data.employeeId,
            date: shiftDate,
            startTime: shiftStart,
            endTime: shiftEnd,
            workArea: data.workArea,
            notes: data.notes,
            isRecurring: true,
            recurringDays: JSON.stringify(data.recurringDays),
            createdBy: session.user.id,
          });
        }
      }

      const created = await prisma.shift.createMany({ data: shifts });
      return NextResponse.json({ message: `${created.count} shifts created`, count: created.count }, { status: 201 });
    } else {
      // Create single shift
      // Handle timezone properly: construct dates in local timezone
      let shiftDate: Date;
      let shiftStart: Date;
      let shiftEnd: Date;

      // Check if we received time strings (HH:MM) or full ISO timestamps
      if (typeof data.startTime === 'string' && data.startTime.length === 5) {
        // Time in HH:MM format - construct local dates
        const [startHour, startMinute] = data.startTime.split(':').map(Number);
        const [endHour, endMinute] = data.endTime.split(':').map(Number);
        
        shiftDate = new Date(data.date);
        shiftDate.setHours(0, 0, 0, 0);
        
        shiftStart = new Date(data.date);
        shiftStart.setHours(startHour, startMinute, 0, 0);
        
        shiftEnd = new Date(data.date);
        shiftEnd.setHours(endHour, endMinute, 0, 0);
      } else {
        // Full ISO timestamps (legacy support)
        shiftDate = new Date(data.date);
        shiftStart = new Date(data.startTime);
        shiftEnd = new Date(data.endTime);
      }

      const shift = await prisma.shift.create({
        data: {
          employeeId: data.employeeId,
          date: shiftDate,
          startTime: shiftStart,
          endTime: shiftEnd,
          workArea: data.workArea,
          notes: data.notes,
          createdBy: session.user.id,
        },
        include: {
          employee: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      });

      return NextResponse.json(shift, { status: 201 });
    }
  } catch (error) {
    console.error('Error creating shift:', error);
    return NextResponse.json(
      { error: 'Failed to create shift' },
      { status: 500 }
    );
  }
}

