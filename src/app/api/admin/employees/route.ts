import { NextRequest, NextResponse } from 'next/server';
import { requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcrypt';

/**
 * GET /api/admin/employees
 * Fetch all employees (staff roles only)
 * Requires: manage_users or user_management permission
 */
export async function GET(request: NextRequest) {
  try {
    console.log('[EMPLOYEES API] GET request received');
    
    // Check authentication and authorization using permission guard
    const { error } = await requireAny(['manage_users', 'user_management', 'view_reports']);
    if (error) {
      console.log('[EMPLOYEES API] Permission denied');
      return error;
    }

    console.log('[EMPLOYEES API] Permission granted, fetching employees...');

    // Staff roles (not customers)
    const staffRoles: Array<'EMPLOYEE' | 'CUSTOMER_SERVICE' | 'ORDER_FULFILLMENT' | 'ADMIN' | 'MANAGER' | 'INVENTORY_MANAGER' | 'ORDERING_MANAGER' | 'WHOLESALE_ACCOUNT_MANAGER' | 'CONTENT_CREATOR' | 'DELIVERY_DRIVER'> = [
      'EMPLOYEE',
      'CUSTOMER_SERVICE',
      'ORDER_FULFILLMENT',
      'ADMIN',
      'MANAGER',
      'INVENTORY_MANAGER',
      'ORDERING_MANAGER',
      'WHOLESALE_ACCOUNT_MANAGER',
      'CONTENT_CREATOR',
      'DELIVERY_DRIVER',
    ];

    // Fetch all employees
    const employees = await prisma.user.findMany({
      where: {
        role: {
          in: staffRoles,
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        department: true,
        employeeId: true,
        hireDate: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: [
        { isActive: 'desc' }, // Active employees first
        { createdAt: 'desc' }, // Then by creation date
      ],
    });

    console.log('[EMPLOYEES API] Found', employees.length, 'employees');

    return NextResponse.json({
      success: true,
      employees,
      count: employees.length,
    });

  } catch (error) {
    console.error('[EMPLOYEES API] Error fetching employees:', error);
    console.error('[EMPLOYEES API] Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    return NextResponse.json(
      { error: 'Failed to fetch employees', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/employees
 * Create a new employee account
 * Requires: manage_users or user_management permission
 */
export async function POST(request: NextRequest) {
  try {
    // Check authentication and authorization using permission guard
    const { error } = await requireAny(['manage_users', 'user_management']);
    if (error) return error;

    const body = await request.json();
    const {
      name,
      email,
      password,
      role,
      phone,
      department,
      employeeId,
      hireDate,
    } = body;

    // Validate required fields
    if (!name || !email || !password || !role) {
      return NextResponse.json(
        { error: 'Missing required fields: name, email, password, and role are required' },
        { status: 400 }
      );
    }

    // Validate role is a staff role
    const staffRoles: string[] = [
      'EMPLOYEE',
      'CUSTOMER_SERVICE',
      'ORDER_FULFILLMENT',
      'ADMIN',
      'MANAGER',
      'INVENTORY_MANAGER',
      'ORDERING_MANAGER',
      'WHOLESALE_ACCOUNT_MANAGER',
      'CONTENT_CREATOR',
      'DELIVERY_DRIVER',
    ];

    if (!staffRoles.includes(role)) {
      return NextResponse.json(
        { error: 'Invalid role: Must be a staff role' },
        { status: 400 }
      );
    }

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    // Validate password strength
    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters long' },
        { status: 400 }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create employee
    const employee = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        hashedPassword,
        role,
        phone: phone || null,
        department: department || null,
        employeeId: employeeId || null,
        hireDate: hireDate ? new Date(hireDate) : new Date(),
        isActive: true,
        emailVerified: new Date(), // Auto-verify employee accounts
        wholesaleStatus: 'NOT_APPLIED', // Employees are not wholesale customers
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        department: true,
        employeeId: true,
        hireDate: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Employee created successfully',
      employee,
    }, { status: 201 });

  } catch (error) {
    console.error('Error creating employee:', error);
    return NextResponse.json(
      { error: 'Failed to create employee' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/employees
 * Update an existing employee
 * Requires: manage_users or user_management permission
 */
export async function PATCH(request: NextRequest) {
  try {
    // Check authentication and authorization using permission guard
    const { error } = await requireAny(['manage_users', 'user_management']);
    if (error) return error;

    const body = await request.json();
    const {
      id,
      name,
      email,
      password,
      role,
      phone,
      department,
      employeeId,
      hireDate,
      isActive,
    } = body;

    // Validate employee ID
    if (!id) {
      return NextResponse.json(
        { error: 'Employee ID is required' },
        { status: 400 }
      );
    }

    // Check if employee exists
    const existingEmployee = await prisma.user.findUnique({
      where: { id },
    });

    if (!existingEmployee) {
      return NextResponse.json(
        { error: 'Employee not found' },
        { status: 404 }
      );
    }

    // Build update data
    const updateData: any = {};

    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email.toLowerCase();
    if (role !== undefined) {
      // Validate role is a staff role
      const staffRoles: string[] = [
        'EMPLOYEE',
        'CUSTOMER_SERVICE',
        'ORDER_FULFILLMENT',
        'ADMIN',
        'MANAGER',
        'INVENTORY_MANAGER',
        'ORDERING_MANAGER',
        'WHOLESALE_ACCOUNT_MANAGER',
        'CONTENT_CREATOR',
        'DELIVERY_DRIVER',
      ];

      if (!staffRoles.includes(role)) {
        return NextResponse.json(
          { error: 'Invalid role: Must be a staff role' },
          { status: 400 }
        );
      }

      updateData.role = role;
    }
    if (phone !== undefined) updateData.phone = phone || null;
    if (department !== undefined) updateData.department = department || null;
    if (employeeId !== undefined) updateData.employeeId = employeeId || null;
    if (hireDate !== undefined) updateData.hireDate = hireDate ? new Date(hireDate) : null;
    if (isActive !== undefined) updateData.isActive = isActive;

    // If password is provided, hash it
    if (password) {
      if (password.length < 8) {
        return NextResponse.json(
          { error: 'Password must be at least 8 characters long' },
          { status: 400 }
        );
      }
      updateData.hashedPassword = await bcrypt.hash(password, 12);
    }

    // Check if email is being changed and if it's already in use
    if (email && email.toLowerCase() !== existingEmployee.email) {
      const emailExists = await prisma.user.findUnique({
        where: { email: email.toLowerCase() },
      });

      if (emailExists) {
        return NextResponse.json(
          { error: 'Email address is already in use' },
          { status: 409 }
        );
      }
    }

    // Update employee
    const updatedEmployee = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        department: true,
        employeeId: true,
        hireDate: true,
        isActive: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Employee updated successfully',
      employee: updatedEmployee,
    });

  } catch (error) {
    console.error('Error updating employee:', error);
    return NextResponse.json(
      { error: 'Failed to update employee' },
      { status: 500 }
    );
  }
}

