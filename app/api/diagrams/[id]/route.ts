import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../../../src/db/index.ts';
import {
  analysisReports,
  devices,
  diagramAccess,
  diagrams,
  links,
  users,
} from '../../../../src/db/schema.ts';
import {
  canDeleteDiagram,
  canEditDiagram,
  canViewDiagram,
  requireApiAuth,
} from '../../../../lib/server-auth';
import {
  diagramCreateSchema,
  diagramSaveSchema,
  validateDiagramGraphIntegrity,
} from '../../../../lib/validation';

async function loadDiagramContext(diagramId: number, userId: number) {
  const [diagram] = await db
    .select({
      id: diagrams.id,
      ownerId: diagrams.ownerId,
      ownerName: users.name,
      ownerEmail: users.email,
      title: diagrams.title,
      description: diagrams.description,
      createdAt: diagrams.createdAt,
      updatedAt: diagrams.updatedAt,
    })
    .from(diagrams)
    .innerJoin(users, eq(diagrams.ownerId, users.id))
    .where(eq(diagrams.id, diagramId))
    .limit(1);

  if (!diagram) return null;

  const [access] = await db
    .select()
    .from(diagramAccess)
    .where(
      and(
        eq(diagramAccess.diagramId, diagramId),
        eq(diagramAccess.userId, userId)
      )
    )
    .limit(1);

  return {
    diagram,
    accessLevel: access?.accessLevel ?? null,
  };
}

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
    const ctx = await loadDiagramContext(diagramId, user.id);
    if (!ctx) {
      return NextResponse.json({ error: 'Схема не найдена.' }, { status: 404 });
    }

    if (!canViewDiagram(user, ctx.diagram.ownerId, ctx.accessLevel)) {
      return NextResponse.json(
        { error: 'Нет прав на просмотр этой схемы.' },
        { status: 403 }
      );
    }

    const [diagramDevices, diagramLinks, latestReports] = await Promise.all([
      db.select().from(devices).where(eq(devices.diagramId, diagramId)),
      db.select().from(links).where(eq(links.diagramId, diagramId)),
      db
        .select()
        .from(analysisReports)
        .where(eq(analysisReports.diagramId, diagramId))
        .orderBy(desc(analysisReports.createdAt))
        .limit(1),
    ]);

    return NextResponse.json({
      diagram: {
        ...ctx.diagram,
        canEdit: canEditDiagram(user, ctx.diagram.ownerId, ctx.accessLevel),
        canDelete: canDeleteDiagram(user, ctx.diagram.ownerId),
      },
      devices: diagramDevices,
      links: diagramLinks,
      latestReport: latestReports[0]?.result ?? null,
    });
  } catch (error) {
    console.error('GET /api/diagrams/[id] failed:', error);
    return NextResponse.json(
      { error: 'Не удалось загрузить схему.' },
      { status: 500 }
    );
  }
}

export async function PUT(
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
    const ctx = await loadDiagramContext(diagramId, user.id);
    if (!ctx) {
      return NextResponse.json({ error: 'Схема не найдена.' }, { status: 404 });
    }

    if (!canEditDiagram(user, ctx.diagram.ownerId, ctx.accessLevel)) {
      return NextResponse.json(
        { error: 'Нет прав на редактирование этой схемы.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = diagramSaveSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue
            ? `${firstIssue.path.join('.')}: ${firstIssue.message}`
            : 'Ошибка валидации данных схемы.',
        },
        { status: 400 }
      );
    }

    const integrity = validateDiagramGraphIntegrity(
      parsed.data.devices,
      parsed.data.links
    );
    if (!integrity.valid) {
      return NextResponse.json({ error: integrity.error }, { status: 400 });
    }

    // Namespace device/link IDs per diagram so IDs are globally unique across diagrams
    const prefix = `d${diagramId}-`;
    const normalizeId = (rawId: string) =>
      rawId.startsWith(prefix) ? rawId : `${prefix}${rawId}`;

    const updatedDiagram = await db.transaction(async (tx) => {
      await tx.delete(links).where(eq(links.diagramId, diagramId));
      await tx.delete(devices).where(eq(devices.diagramId, diagramId));

      if (parsed.data.devices.length > 0) {
        await tx.insert(devices).values(
          parsed.data.devices.map((dev) => ({
            id: normalizeId(dev.id),
            diagramId,
            type: dev.type,
            name: dev.name,
            model: dev.model,
            vendor: dev.vendor,
            location: dev.location,
            description: dev.description,
            hostname: dev.hostname,
            ip: dev.ip,
            mask: dev.mask,
            mac: dev.mac,
            vlan: dev.vlan,
            portsCount: dev.portsCount,
            status: dev.status,
            posX: dev.posX,
            posY: dev.posY,
            props: dev.props,
          }))
        );
      }

      if (parsed.data.links.length > 0) {
        await tx.insert(links).values(
          parsed.data.links.map((l) => ({
            id: normalizeId(l.id),
            diagramId,
            sourceDeviceId: normalizeId(l.sourceDeviceId),
            targetDeviceId: normalizeId(l.targetDeviceId),
            sourcePort: l.sourcePort,
            targetPort: l.targetPort,
            medium: l.medium,
            bandwidthMbps: l.bandwidthMbps,
            latencyMs: l.latencyMs,
            lengthM: l.lengthM,
            status: l.status,
            label: l.label,
          }))
        );
      }

      const [updated] = await tx
        .update(diagrams)
        .set({
          title: parsed.data.title ?? ctx.diagram.title,
          description: parsed.data.description ?? ctx.diagram.description,
          updatedAt: new Date(),
        })
        .where(eq(diagrams.id, diagramId))
        .returning();

      return updated;
    });

    const [savedDevices, savedLinks] = await Promise.all([
      db.select().from(devices).where(eq(devices.diagramId, diagramId)),
      db.select().from(links).where(eq(links.diagramId, diagramId)),
    ]);

    return NextResponse.json({
      diagram: updatedDiagram,
      devices: savedDevices,
      links: savedLinks,
    });
  } catch (error) {
    console.error('PUT /api/diagrams/[id] failed:', error);
    return NextResponse.json(
      { error: 'Не удалось сохранить изменения схемы.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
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
    const ctx = await loadDiagramContext(diagramId, user.id);
    if (!ctx) {
      return NextResponse.json({ error: 'Схема не найдена.' }, { status: 404 });
    }
    if (!canEditDiagram(user, ctx.diagram.ownerId, ctx.accessLevel)) {
      return NextResponse.json(
        { error: 'Нет прав на переименование этой схемы.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = diagramCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Некорректные данные.' },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(diagrams)
      .set({
        title: parsed.data.title,
        description: parsed.data.description,
        updatedAt: new Date(),
      })
      .where(eq(diagrams.id, diagramId))
      .returning();

    return NextResponse.json({ diagram: updated });
  } catch (error) {
    console.error('PATCH /api/diagrams/[id] failed:', error);
    return NextResponse.json(
      { error: 'Не удалось обновить схему.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
    const ctx = await loadDiagramContext(diagramId, user.id);
    if (!ctx) {
      return NextResponse.json({ error: 'Схема не найдена.' }, { status: 404 });
    }
    if (!canDeleteDiagram(user, ctx.diagram.ownerId)) {
      return NextResponse.json(
        { error: 'Удалять схему может только её владелец или администратор.' },
        { status: 403 }
      );
    }

    await db.delete(diagrams).where(eq(diagrams.id, diagramId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/diagrams/[id] failed:', error);
    return NextResponse.json(
      { error: 'Не удалось удалить схему.' },
      { status: 500 }
    );
  }
}
