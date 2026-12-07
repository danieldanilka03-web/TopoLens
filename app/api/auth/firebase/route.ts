import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '../../../../src/db/index.ts';
import { users } from '../../../../src/db/schema.ts';
import { ensureSeeded } from '../../../../src/db/seed-data.ts';
import { adminAuth } from '../../../../src/lib/firebase-admin.ts';
import {
  buildSessionCookieHeader,
  isRequestHttps,
  signSessionToken,
} from '../../../../lib/auth';
import { verifyCsrfOrigin } from '../../../../lib/server-auth';

export async function POST(req: NextRequest) {
  try {
    if (!verifyCsrfOrigin(req)) {
      return NextResponse.json(
        { error: 'Недопустимый источник запроса.' },
        { status: 403 }
      );
    }

    await ensureSeeded();

    const body = await req.json().catch(() => null);
    const idToken = typeof body?.idToken === 'string' ? body.idToken : '';
    if (!idToken) {
      return NextResponse.json(
        { error: 'Отсутствует токен Firebase.' },
        { status: 400 }
      );
    }

    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email || '').toLowerCase();
    if (!email) {
      return NextResponse.json(
        { error: 'Аккаунт Google не содержит email.' },
        { status: 400 }
      );
    }

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    let user = existing[0];

    if (!user) {
      const [created] = await db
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
        .returning();
      user = created;
    } else if (!user.uid) {
      const [updated] = await db
        .update(users)
        .set({ uid: decoded.uid })
        .where(eq(users.id, user.id))
        .returning();
      user = updated;
    }

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: 'Учётная запись заблокирована администратором.' },
        { status: 403 }
      );
    }

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const isHttps = isRequestHttps(req.headers, req.url);
    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
    res.headers.append('Set-Cookie', buildSessionCookieHeader(token, isHttps));
    return res;
  } catch (error) {
    console.error('Firebase auth exchange error:', error);
    return NextResponse.json(
      { error: 'Не удалось проверить авторизацию Google.' },
      { status: 401 }
    );
  }
}
