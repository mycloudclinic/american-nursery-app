import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/staff/employees
 * Get list of staff members
 */
export async function GET(request: NextRequest) {
  try {
    const { error } = await requireAny(['manage_users', 'user_management', 'view_reports']);
    if (error) return error;

    const staffRoles: Array<'EMPLOYEE' | 'MANAGER' | 'ADMIN' | 'INVENTORY_MANAGER' | 'ORDERING_MANAGER' | 'ORDER_FULFILLMENT' | 'DELIVERY_DRIVER' | 'CUSTOMER_SERVICE' | 'CONTENT_CREATOR' | 'WHOLESALE_ACCOUNT_MANAGER'> = [
      'EMPLOYEE', 'MANAGER', 'ADMIN', 'INVENTORY_MANAGER', 
      'ORDERING_MANAGER', 'ORDER_FULFILLMENT', 'DELIVERY_DRIVER',
      'CUSTOMER_SERVICE', 'CONTENT_CREATOR', 'WHOLESALE_ACCOUNT_MANAGER'
    ];

    const employees = await prisma.user.findMany({
      where: {
        role: { in: staffRoles },
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        image: true,
        phone: true,
        department: true,
        employeeId: true,
      },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({ employees });
  } catch (error) {
    console.error('Error fetching employees:', error);
    return NextResponse.json(
      { error: 'Failed to fetch employees' },
      { status: 500 }
    );
  }
}

