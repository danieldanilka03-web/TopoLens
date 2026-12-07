import { NextRequest, NextResponse } from 'next/server';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from '../../../src/db/index.ts';
import { devices, deviceTypes } from '../../../src/db/schema.ts';
import { ensureSeeded } from '../../../src/db/seed-data.ts';
import { requireApiAuth } from '../../../lib/server-auth';
import {
  deviceTypeCodeSchema,
  deviceTypeCreateSchema,
  deviceTypeUpdateSchema,
} from '../../../lib/validation';

export async function GET(req: NextRequest) {
  const authResult = await requireApiAuth(req);
  if (authResult.response) return authResult.response;

  try {
    await ensureSeeded();
    const [rows, usageRows] = await Promise.all([
      db.select().from(deviceTypes).orderBy(asc(deviceTypes.id)),
      db
        .select({
          type: devices.type,
          count: sql<number>`count(*)::int`,
        })
        .from(devices)
        .groupBy(devices.type),
    ]);

    const usageMap = new Map(usageRows.map((u) => [u.type, u.count]));

    return NextResponse.json({
      deviceTypes: rows.map((row) => ({
        ...row,
        usageCount: usageMap.get(row.code) ?? 0,
      })),
    });
  } catch (error) {
    console.error('GET /api/device-types failed:', error);
    return NextResponse.json(
      { error: 'Не удалось загрузить справочник типов устройств.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const authResult = await requireApiAuth(req, ['admin']);
  if (authResult.response) return authResult.response;

  try {
    await ensureSeeded();
    const body = await req.json().catch(() => null);
    const parsed = deviceTypeCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            'Некорректные параметры нового типа устройства.',
        },
        { status: 400 }
      );
    }

    const existing = await db
      .select({ id: deviceTypes.id })
      .from(deviceTypes)
      .where(eq(deviceTypes.code, parsed.data.code))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: `Тип с кодом «${parsed.data.code}» уже существует.` },
        { status: 409 }
      );
    }

    const [created] = await db
      .insert(deviceTypes)
      .values({
        code: parsed.data.code,
        label: parsed.data.label,
        defaultPorts: parsed.data.defaultPorts,
        defaultModel: parsed.data.defaultModel,
        defaultVendor: parsed.data.defaultVendor,
        description: parsed.data.description,
      })
      .returning();

    return NextResponse.json(
      { deviceType: { ...created, usageCount: 0 } },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/device-types failed:', error);
    return NextResponse.json(
      { error: 'Не удалось создать тип устройства.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const authResult = await requireApiAuth(req, ['admin']);
  if (authResult.response) return authResult.response;

  try {
    const body = await req.json().catch(() => null);
    const codeParsed = deviceTypeCodeSchema.safeParse(body?.code);
    if (!codeParsed.success) {
      return NextResponse.json(
        { error: 'Некорректный код типа устройства.' },
        { status: 400 }
      );
    }

    const parsed = deviceTypeUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            'Некорректные параметры типа устройства.',
        },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(deviceTypes)
      .set({
        label: parsed.data.label,
        defaultPorts: parsed.data.defaultPorts,
        defaultModel: parsed.data.defaultModel,
        defaultVendor: parsed.data.defaultVendor,
        description: parsed.data.description,
      })
      .where(eq(deviceTypes.code, codeParsed.data))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: 'Тип устройства не найден.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ deviceType: updated });
  } catch (error) {
    console.error('PATCH /api/device-types failed:', error);
    return NextResponse.json(
      { error: 'Не удалось обновить справочник типов устройств.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireApiAuth(req, ['admin']);
  if (authResult.response) return authResult.response;

  try {
    const queryCode = req.nextUrl.searchParams.get('code');
    let rawCode: unknown = queryCode;
    if (!rawCode) {
      const body = await req.json().catch(() => null);
      rawCode = body?.code;
    }

    const codeParsed = deviceTypeCodeSchema.safeParse(rawCode);
    if (!codeParsed.success) {
      return NextResponse.json(
        { error: 'Некорректный код типа устройства для удаления.' },
        { status: 400 }
      );
    }

    const code = codeParsed.data;

    const [existing] = await db
      .select()
      .from(deviceTypes)
      .where(eq(deviceTypes.code, code))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: 'Тип устройства не найден.' },
        { status: 404 }
      );
    }

    // Check if any diagrams currently contain devices of this type
    const [usage] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(devices)
      .where(eq(devices.type, code));

    const usageCount = usage?.count ?? 0;
    if (usageCount > 0) {
      return NextResponse.json(
        {
          error: `Нельзя удалить тип «${existing.label}»: он используется на существующих схемах (${usageCount} устр.).`,
        },
        { status: 409 }
      );
    }

    await db.delete(deviceTypes).where(eq(deviceTypes.code, code));

    return NextResponse.json({ ok: true, code });
  } catch (error) {
    console.error('DELETE /api/device-types failed:', error);
    return NextResponse.json(
      { error: 'Не удалось удалить тип устройства.' },
      { status: 500 }
    );
  }
}
