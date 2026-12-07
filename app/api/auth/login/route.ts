import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from '../../../../src/db/index.ts';
import { users } from '../../../../src/db/schema.ts';
import { ensureSeeded } from '../../../../src/db/seed-data.ts';
import {
  buildSessionCookieHeader,
  isRequestHttps,
  signSessionToken,
} from '../../../../lib/auth';
import { loginSchema } from '../../../../lib/validation';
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
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Неверные учётные данные.' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || !user.passwordHash) {
      return NextResponse.json(
        { error: 'Неверный email или пароль.' },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: 'Учётная запись заблокирована администратором.' },
        { status: 403 }
      );
    }

    const passwordValid = await bcrypt.compare(
      parsed.data.password,
      user.passwordHash
    );
    if (!passwordValid) {
      return NextResponse.json(
        { error: 'Неверный email или пароль.' },
        { status: 401 }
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
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Не удалось выполнить вход. Повторите попытку позже.' },
      { status: 500 }
    );
  }
}
