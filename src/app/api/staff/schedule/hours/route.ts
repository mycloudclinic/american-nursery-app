import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/staff/schedule/hours
 * Get weekly hours for employees
 */
export async function GET(request: NextRequest) {
  try {
    const { error } = await requireAny(['view_reports', 'manage_users']);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const weekStart = searchParams.get('weekStart');
    const employeeId = searchParams.get('employeeId');

    if (!weekStart) {
      return NextResponse.json(
        { error: 'weekStart parameter is required' },
        { status: 400 }
      );
    }

    const start = new Date(weekStart);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);

    const where: any = {
      date: {
        gte: start,
        lt: end,
      },
    };

    if (employeeId) {
      where.employeeId = employeeId;
    }

    // Get all shifts for the week
    const shifts = await prisma.shift.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Calculate hours per employee
    const employeeHours = new Map<string, {
      employeeId: string;
      employeeName: string;
      totalHours: number;
      shifts: Array<{
        id: string;
        date: string;
        hours: number;
        workArea: string;
      }>;
      isOvertime: boolean;
    }>();

    shifts.forEach(shift => {
      const hours = (new Date(shift.endTime).getTime() - new Date(shift.startTime).getTime()) / (1000 * 60 * 60);
      
      if (!employeeHours.has(shift.employeeId)) {
        employeeHours.set(shift.employeeId, {
          employeeId: shift.employeeId,
          employeeName: shift.employee.name || 'Unknown',
          totalHours: 0,
          shifts: [],
          isOvertime: false,
        });
      }

      const emp = employeeHours.get(shift.employeeId)!;
      emp.totalHours += hours;
      emp.shifts.push({
        id: shift.id,
        date: shift.date.toISOString(),
        hours,
        workArea: shift.workArea,
      });
      emp.isOvertime = emp.totalHours > 40;
    });

    const result = Array.from(employeeHours.values());

    return NextResponse.json({
      weekStart: start.toISOString(),
      weekEnd: end.toISOString(),
      employees: result,
      overtimeCount: result.filter(e => e.isOvertime).length,
    });
  } catch (error) {
    console.error('Error calculating hours:', error);
    return NextResponse.json(
      { error: 'Failed to calculate hours' },
      { status: 500 }
    );
  }
}

