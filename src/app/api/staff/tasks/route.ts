import { NextRequest, NextResponse } from 'next/server';
import { requireUser, requireAny } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Validation schema for creating tasks
const createTaskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().optional(),
  assignedTo: z.string().min(1, 'Assignee is required'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  category: z.enum([
    'GENERAL', 'INVENTORY', 'CUSTOMER_SERVICE', 'MAINTENANCE',
    'DELIVERY', 'STOCKING', 'CLEANING', 'PLANT_CARE', 'YARD_WORK', 'ORDERING', 'ADMINISTRATIVE'
  ]).default('GENERAL'),
  dueDate: z.string().datetime().optional(),
  workArea: z.enum([
    'BACK_YARD', 'FRONT_YARD', 'REGISTER', 'DELIVERY', 
    'FORKLIFT', 'ACCOUNTING', 'CUSTOMER_SERVICE', 'GREENHOUSE',
    'LOADING_DOCK', 'OFFICE', 'PLANTING'
  ]).optional(),
  estimatedHours: z.number().positive().optional(),
  relatedShiftId: z.string().optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().optional(),
});

/**
 * GET /api/staff/tasks
 * Get tasks (filtered by assignee or all)
 */
export async function GET(request: NextRequest) {
  try {
    const { session, error } = await requireUser();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const assignedTo = searchParams.get('assignedTo');
    const status = searchParams.get('status');
    const priority = searchParams.get('priority');
    const category = searchParams.get('category');
    const dueDate = searchParams.get('dueDate');
    const shiftId = searchParams.get('shiftId');

    const where: any = {};
    
    // If not staff, only show own tasks
    const isStaff = ['MANAGER', 'ADMIN'].includes((session.user as any).role);
    if (!isStaff) {
      where.assignedTo = session.user.id;
    } else if (assignedTo) {
      where.assignedTo = assignedTo;
    }

    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (category) where.category = category;
    if (shiftId) where.relatedShiftId = shiftId;
    
    if (dueDate) {
      const date = new Date(dueDate);
      const nextDay = new Date(date);
      nextDay.setDate(nextDay.getDate() + 1);
      where.dueDate = {
        gte: date,
        lt: nextDay,
      };
    }

    const tasks = await prisma.task.findMany({
      where,
      include: {
        assignee: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
        assigner: {
          select: {
            id: true,
            name: true,
          },
        },
        shift: {
          select: {
            id: true,
            date: true,
            startTime: true,
            endTime: true,
          },
        },
        comments: {
          include: {
            user: {
              select: {
                name: true,
                image: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: [
        { priority: 'desc' },
        { dueDate: 'asc' },
        { createdAt: 'desc' },
      ],
    });

    return NextResponse.json({ tasks });
  } catch (error) {
    console.error('Error fetching tasks:', error);
    return NextResponse.json(
      { error: 'Failed to fetch tasks' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/staff/tasks
 * Create a new task
 */
export async function POST(request: NextRequest) {
  try {
    const { session, error } = await requireAny(['manage_users']);
    if (error) return error;

    const body = await request.json();
    const validationResult = createTaskSchema.safeParse(body);
    
    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // Verify assignee exists
    const assignee = await prisma.user.findUnique({
      where: { id: data.assignedTo },
    });

    if (!assignee) {
      return NextResponse.json(
        { error: 'Assignee not found' },
        { status: 404 }
      );
    }

    // Create task
    const task = await prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        assignedTo: data.assignedTo,
        assignedBy: session.user.id,
        priority: data.priority,
        category: data.category,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        workArea: data.workArea,
        estimatedHours: data.estimatedHours,
        relatedShiftId: data.relatedShiftId,
        tags: data.tags ? JSON.stringify(data.tags) : null,
        notes: data.notes,
      },
      include: {
        assignee: {
          select: {
            name: true,
            email: true,
          },
        },
        assigner: {
          select: {
            name: true,
          },
        },
      },
    });

    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    console.error('Error creating task:', error);
    return NextResponse.json(
      { error: 'Failed to create task' },
      { status: 500 }
    );
  }
}

