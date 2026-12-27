import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import type { Session } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { hasPermission } from '@/lib/auth/rbac';
import type { PermissionType, UserRole } from '@/types/auth';

/**
 * Shared auth/permission guards for API routes.
 * Always validate on the server. Never rely on client-only checks.
 */

export async function requireUser(): Promise<{ session: Session; error?: NextResponse }> {
  try {
    console.log('[AUTH GUARD] Getting server session...');
    const session = (await getServerSession(authOptions)) as Session | null;
    console.log('[AUTH GUARD] Session:', session ? { user: { email: session.user?.email, role: session.user?.role } } : 'null');
    
    if (!session?.user) {
      console.log('[AUTH GUARD] No session or user found, returning 401');
      return {
        // 401 since there is no authenticated user
        session: undefined as unknown as Session,
        error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
      };
    }
    
    console.log('[AUTH GUARD] Session valid, user:', session.user.email);
    return { session };
  } catch (err) {
    console.error('[AUTH GUARD] Error in requireUser:', err);
    return {
      session: undefined as unknown as Session,
      error: NextResponse.json({ error: 'Session error', details: err instanceof Error ? err.message : String(err) }, { status: 500 }),
    };
  }
}

export async function requireAny(required: PermissionType[] | PermissionType): Promise<{
  session: Session;
  error?: NextResponse;
}> {
  try {
    const { session, error } = await requireUser();
    if (error) return { session: undefined as unknown as Session, error };

    const list = Array.isArray(required) ? required : [required];
    const role = session.user.role as any;
    
    console.log('[AUTH GUARD] Checking permissions:', { role, required: list });
    
    const allowed = list.some((perm) => hasPermission(role, perm));
    
    console.log('[AUTH GUARD] Permission check result:', allowed);

    if (!allowed) {
      // 403 since user is authenticated but lacks permission
      return {
        session,
        error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
      };
    }

    return { session };
  } catch (err) {
    console.error('[AUTH GUARD] Error in requireAny:', err);
    return {
      session: undefined as unknown as Session,
      error: NextResponse.json({ error: 'Internal auth error', details: err instanceof Error ? err.message : String(err) }, { status: 500 }),
    };
  }
}

export async function requireRoleIn(roles: UserRole[]): Promise<{
  session: Session;
  error?: NextResponse;
}> {
  const { session, error } = await requireUser();
  if (error) return { session: undefined as unknown as Session, error };
  const role = session.user.role as UserRole;
  if (!roles.includes(role)) {
    return { session, error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }
  return { session };
}


