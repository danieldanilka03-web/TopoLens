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

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApiAuth(req);
  if (authResult.response) return authResult.response;
  const { user } = authResult;

  const { id } = await context.params;
  const diagramId = Number(id);
  if (!Number.isInteger(diagramId) || diagramId <= 0) {
    return NextResponse.json({ error: 'Некорректный ID схемы.' }, { status: 400 });
  }

  try {
    const [diagram] = await db
      .select()
      .from(diagrams)
      .where(eq(diagrams.id, diagramId))
      .limit(1);

    if (!diagram) {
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

    if (!canViewDiagram(user, diagram.ownerId, access?.accessLevel ?? null)) {
      return NextResponse.json(
        { error: 'Нет прав на экспорт этой схемы.' },
        { status: 403 }
      );
    }

    const [diagramDevices, diagramLinks] = await Promise.all([
      db.select().from(devices).where(eq(devices.diagramId, diagramId)),
      db.select().from(links).where(eq(links.diagramId, diagramId)),
    ]);

    const payload = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      title: diagram.title,
      description: diagram.description,
      devices: diagramDevices.map(({ diagramId: _dId, ...rest }) => rest),
      links: diagramLinks.map(({ diagramId: _dId, ...rest }) => rest),
    };

    const safeFileName = `topology-${diagramId}.json`;
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${safeFileName}"`,
      },
    });
  } catch (error) {
    console.error('GET /api/diagrams/[id]/export failed:', error);
    return NextResponse.json(
      { error: 'Не удалось экспортировать схему.' },
      { status: 500 }
    );
  }
}
