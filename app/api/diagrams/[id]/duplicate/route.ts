import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '../../../../../src/db/index.ts';
import {
  devices,
  diagramAccess,
  diagrams,
  links,
} from '../../../../../src/db/schema.ts';
import { canViewDiagram, requireApiAuth } from '../../../../../lib/server-auth';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApiAuth(req, ['admin', 'engineer']);
  if (authResult.response) return authResult.response;
  const { user } = authResult;

  const { id } = await context.params;
  const diagramId = Number(id);
  if (!Number.isInteger(diagramId) || diagramId <= 0) {
    return NextResponse.json({ error: 'Некорректный ID схемы.' }, { status: 400 });
  }

  try {
    const [original] = await db
      .select()
      .from(diagrams)
      .where(eq(diagrams.id, diagramId))
      .limit(1);

    if (!original) {
      return NextResponse.json({ error: 'Схема не найдена.' }, { status: 404 });
    }

    const [access] = await db
      .select()
      .from(diagramAccess)
      .where(
        and(
          eq(diagramAccess.diagramId, diagramId),
          eq(diagramAccess.userId, user.id)
        )
      )
      .limit(1);

    if (!canViewDiagram(user, original.ownerId, access?.accessLevel ?? null)) {
      return NextResponse.json(
        { error: 'Нет доступа к исходной схеме.' },
        { status: 403 }
      );
    }

    const [origDevices, origLinks] = await Promise.all([
      db.select().from(devices).where(eq(devices.diagramId, diagramId)),
      db.select().from(links).where(eq(links.diagramId, diagramId)),
    ]);

    const duplicated = await db.transaction(async (tx) => {
      const [copy] = await tx
        .insert(diagrams)
        .values({
          ownerId: user.id,
          title: `${original.title} (копия)`,
          description: original.description,
        })
        .returning();

      const idMap = new Map<string, string>();
      for (const dev of origDevices) {
        idMap.set(dev.id, `d${copy.id}-${crypto.randomUUID().slice(0, 8)}`);
      }

      if (origDevices.length > 0) {
        await tx.insert(devices).values(
          origDevices.map((dev) => ({
            ...dev,
            id: idMap.get(dev.id)!,
            diagramId: copy.id,
          }))
        );
      }

      if (origLinks.length > 0) {
        await tx.insert(links).values(
          origLinks.map((l) => ({
            ...l,
            id: `d${copy.id}-l-${crypto.randomUUID().slice(0, 8)}`,
            diagramId: copy.id,
            sourceDeviceId: idMap.get(l.sourceDeviceId)!,
            targetDeviceId: idMap.get(l.targetDeviceId)!,
          }))
        );
      }

      return copy;
    });

    return NextResponse.json({ diagram: duplicated }, { status: 201 });
  } catch (error) {
    console.error('POST /api/diagrams/[id]/duplicate failed:', error);
    return NextResponse.json(
      { error: 'Не удалось дублировать схему.' },
      { status: 500 }
    );
  }
}
