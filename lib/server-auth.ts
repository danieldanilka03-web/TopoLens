import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { db } from '../src/db/index.ts';
import { users, type UserRole } from '../src/db/schema.ts';
import { SESSION_COOKIE_NAME, verifySessionToken } from './auth';

export interface AuthenticatedUser {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
}

export function verifyCsrfOrigin(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  if (req.headers.get('x-requested-with') === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.get('origin');
  if (!origin) {
    // Non-browser or same-origin curl without Origin header
    return true;
  }
  try {
    const originHost = new URL(origin).host;
    const expectedHost =
      req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
    if (!expectedHost) return true;
    return originHost === expectedHost.split(',')[0].trim();
  } catch {
    return false;
  }
}

export async function getCurrentUser(
  req?: NextRequest
): Promise<AuthenticatedUser | null> {
  try {
    // 1. Check Authorization: Bearer <Firebase ID Token> if provided
    const authHeader = req?.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const idToken = authHeader.slice(7).trim();
      try {
        const { adminAuth } = await import('../src/lib/firebase-admin.ts');
        const decoded = await adminAuth.verifyIdToken(idToken);
        const email = (decoded.email || '').toLowerCase();
        if (email) {
          const existing = await db
            .select({
              id: users.id,
              email: users.email,
              name: users.name,
              role: users.role,
              isActive: users.isActive,
            })
            .from(users)
            .where(eq(users.email, email))
            .limit(1);

          if (existing.length > 0) {
            return existing[0].isActive ? existing[0] : null;
          }

          const inserted = await db
            .insert(users)
            .values({
              uid: decoded.uid,
              email,
              name: decoded.name || email.split('@')[0],
              role: 'engineer',
              isActive: true,
            })
            .onConflictDoUpdate({
              target: users.email,
              set: { uid: decoded.uid },
            })
            .returning({
              id: users.id,
              email: users.email,
              name: users.name,
              role: users.role,
              isActive: users.isActive,
            });
          return inserted[0]?.isActive ? inserted[0] : null;
        }
      } catch {
        // Fall through to cookie session
      }
    }

    // 2. Check HttpOnly JWT session cookie
    let token: string | undefined;
    if (req) {
      token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    } else {
      const cookieStore = await cookies();
      token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    }

    if (!token) return null;

    const payload = await verifySessionToken(token);
    if (!payload) return null;

    // Re-verify user exists and is still active (and pick up latest role changes immediately)
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.id, payload.userId))
      .limit(1);

    if (rows.length === 0 || !rows[0].isActive) {
      return null;
    }

    return rows[0];
  } catch (error) {
    console.error('Error resolving authenticated user:', error);
    return null;
  }
}

export async function requireApiAuth(
  req: NextRequest,
  allowedRoles?: UserRole[]
): Promise<
  | { user: AuthenticatedUser; response?: undefined }
  | { user?: undefined; response: NextResponse }
> {
  if (!verifyCsrfOrigin(req)) {
    return {
      response: NextResponse.json(
        { error: 'Недопустимый источник запроса (CSRF).' },
        { status: 403 }
      ),
    };
  }

  const user = await getCurrentUser(req);
  if (!user) {
    return {
      response: NextResponse.json(
        { error: 'Требуется авторизация.' },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      response: NextResponse.json(
        { error: 'Недостаточно прав для выполнения этого действия.' },
        { status: 403 }
      ),
    };
  }

  return { user };
}

export function canViewDiagram(
  user: AuthenticatedUser,
  ownerId: number,
  sharedAccessLevel?: 'viewer' | 'editor' | null
): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'viewer') return true;
  // Engineer can view own diagrams and diagrams explicitly shared with them
  return ownerId === user.id || Boolean(sharedAccessLevel);
}

export function canEditDiagram(
  user: AuthenticatedUser,
  ownerId: number,
  sharedAccessLevel?: 'viewer' | 'editor' | null
): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'viewer') return false;
  return ownerId === user.id || sharedAccessLevel === 'editor';
}

export function canDeleteDiagram(
  user: AuthenticatedUser,
  ownerId: number
): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'viewer') return false;
  return ownerId === user.id;
}
