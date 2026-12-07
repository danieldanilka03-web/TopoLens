import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from '../../../../src/db/index.ts';
import { users } from '../../../../src/db/schema.ts';
import { requireApiAuth } from '../../../../lib/server-auth';
import { updateUserSchema } from '../../../../lib/validation';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApiAuth(req, ['admin']);
  if (authResult.response) return authResult.response;
  const { user: currentAdmin } = authResult;

  const { id } = await context.params;
  const targetUserId = Number(id);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return NextResponse.json(
      { error: 'Некорректный ID пользователя.' },
      { status: 400 }
    );
  }

  try {
    const body = await req.json().catch(() => null);
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Некорректные данные.' },
        { status: 400 }
      );
    }

    // Prevent self-lockout
    if (targetUserId === currentAdmin.id) {
      if (parsed.data.isActive === false) {
        return NextResponse.json(
          { error: 'Нельзя заблокировать собственную учётную запись.' },
          { status: 400 }
        );
      }
      if (parsed.data.role && parsed.data.role !== 'admin') {
        return NextResponse.json(
          { error: 'Нельзя понизить собственную роль администратора.' },
          { status: 400 }
        );
      }
    }

    const updateValues: {
      name?: string;
      role?: 'admin' | 'engineer' | 'viewer';
      isActive?: boolean;
      passwordHash?: string;
    } = {};

    if (parsed.data.name !== undefined) updateValues.name = parsed.data.name;
    if (parsed.data.role !== undefined) updateValues.role = parsed.data.role;
    if (parsed.data.isActive !== undefined)
      updateValues.isActive = parsed.data.isActive;
    if (parsed.data.password) {
      updateValues.passwordHash = await bcrypt.hash(parsed.data.password, 10);
    }

    if (Object.keys(updateValues).length === 0) {
      return NextResponse.json(
        { error: 'Нет полей для обновления.' },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(users)
      .set(updateValues)
      .where(eq(users.id, targetUserId))
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
        createdAt: users.createdAt,
      });

    if (!updated) {
      return NextResponse.json(
        { error: 'Пользователь не найден.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error('PATCH /api/users/[id] failed:', error);
    return NextResponse.json(
      { error: 'Не удалось обновить данные пользователя.' },
      { status: 500 }
    );
  }
}
