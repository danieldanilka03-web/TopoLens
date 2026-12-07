import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { desc, eq } from 'drizzle-orm';
import { db } from '../../../src/db/index.ts';
import { users } from '../../../src/db/schema.ts';
import { requireApiAuth } from '../../../lib/server-auth';
import { createUserSchema } from '../../../lib/validation';

export async function GET(req: NextRequest) {
  const authResult = await requireApiAuth(req, ['admin']);
  if (authResult.response) return authResult.response;

  try {
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt));

    return NextResponse.json({ users: rows });
  } catch (error) {
    console.error('GET /api/users failed:', error);
    return NextResponse.json(
      { error: 'Не удалось загрузить список пользователей.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const authResult = await requireApiAuth(req, ['admin']);
  if (authResult.response) return authResult.response;

  try {
    const body = await req.json().catch(() => null);
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Некорректные данные пользователя.' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: 'Пользователь с таким email уже существует.' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    const [created] = await db
      .insert(users)
      .values({
        email,
        name: parsed.data.name,
        passwordHash,
        role: parsed.data.role,
        isActive: parsed.data.isActive,
      })
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
        createdAt: users.createdAt,
      });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    console.error('POST /api/users failed:', error);
    return NextResponse.json(
      { error: 'Не удалось создать пользователя.' },
      { status: 500 }
    );
  }
}
