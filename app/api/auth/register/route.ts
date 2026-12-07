import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { users } from '../../../../src/db/schema.ts';
import { ensureSeeded } from '../../../../src/db/seed-data.ts';
import {
  buildSessionCookieHeader,
  isRequestHttps,
  signSessionToken,
} from '../../../../lib/auth';
import { verifyCsrfOrigin } from '../../../../lib/server-auth';

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Имя должно содержать минимум 2 символа.')
    .max(80, 'Имя слишком длинное.'),
  email: z
    .string()
    .trim()
    .email('Введите корректный адрес электронной почты.')
    .max(120, 'Адрес электронной почты слишком длинный.'),
  password: z
    .string()
    .min(6, 'Пароль должен содержать минимум 6 символов.')
    .max(128, 'Пароль слишком длинный.'),
});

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
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || 'Проверьте заполненные поля.',
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: 'Пользователь с таким email уже зарегистрирован.' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    // Self-registered accounts always receive the standard 'engineer' role;
    // admin elevation is strictly managed by administrators via /api/users.
    const [created] = await db
      .insert(users)
      .values({
        email,
        name: parsed.data.name,
        passwordHash,
        role: 'engineer',
        isActive: true,
      })
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
      });

    const token = await signSessionToken({
      userId: created.id,
      email: created.email,
      name: created.name,
      role: created.role,
    });

    const isHttps = isRequestHttps(req.headers, req.url);
    const res = NextResponse.json({ user: created }, { status: 201 });
    res.headers.append('Set-Cookie', buildSessionCookieHeader(token, isHttps));
    return res;
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json(
      { error: 'Не удалось завершить регистрацию. Повторите попытку позже.' },
      { status: 500 }
    );
  }
}
