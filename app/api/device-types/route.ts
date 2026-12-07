import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db } from '../../../src/db/index.ts';
import { deviceTypes, type DeviceTypeCode } from '../../../src/db/schema.ts';
import { ensureSeeded } from '../../../src/db/seed-data.ts';
import { requireApiAuth } from '../../../lib/server-auth';
import { DEVICE_TYPE_CODES, deviceTypeUpdateSchema } from '../../../lib/validation';

export async function GET(req: NextRequest) {
  const authResult = await requireApiAuth(req);
  if (authResult.response) return authResult.response;

  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(deviceTypes)
      .orderBy(asc(deviceTypes.id));
    return NextResponse.json({ deviceTypes: rows });
  } catch (error) {
    console.error('GET /api/device-types failed:', error);
    return NextResponse.json(
      { error: 'Не удалось загрузить справочник типов устройств.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const authResult = await requireApiAuth(req, ['admin']);
  if (authResult.response) return authResult.response;

  try {
    const body = await req.json().catch(() => null);
    const code = body?.code as DeviceTypeCode | undefined;
    if (!code || !DEVICE_TYPE_CODES.includes(code)) {
      return NextResponse.json(
        { error: 'Некорректный код типа устройства.' },
        { status: 400 }
      );
    }

    const parsed = deviceTypeUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Некорректные параметры типа устройства.' },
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
      .where(eq(deviceTypes.code, code))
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
