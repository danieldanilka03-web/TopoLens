import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '../../../../../src/db/index.ts';
import {
  devices,
  diagramAccess,
  diagrams,
  links,
} from '../../../../../src/db/schema.ts';
import { canEditDiagram, requireApiAuth } from '../../../../../lib/server-auth';
import {
  diagramImportSchema,
  validateDiagramGraphIntegrity,
} from '../../../../../lib/validation';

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

    if (!canEditDiagram(user, diagram.ownerId, access?.accessLevel ?? null)) {
      return NextResponse.json(
        { error: 'Нет прав на импорт данных в эту схему.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = diagramImportSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue
            ? `Ошибка формата JSON (${firstIssue.path.join('.')}): ${firstIssue.message}`
            : 'Некорректный формат файла JSON.',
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

    await db.transaction(async (tx) => {
      await tx.delete(links).where(eq(links.diagramId, diagramId));
      await tx.delete(devices).where(eq(devices.diagramId, diagramId));

      const idMap = new Map<string, string>();
      for (const dev of parsed.data.devices) {
        idMap.set(dev.id, `d${diagramId}-${crypto.randomUUID().slice(0, 8)}`);
      }

      if (parsed.data.devices.length > 0) {
        await tx.insert(devices).values(
          parsed.data.devices.map((dev) => ({
            id: idMap.get(dev.id)!,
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
            id: `d${diagramId}-l-${crypto.randomUUID().slice(0, 8)}`,
            diagramId,
            sourceDeviceId: idMap.get(l.sourceDeviceId)!,
            targetDeviceId: idMap.get(l.targetDeviceId)!,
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

      await tx
        .update(diagrams)
        .set({
          title: parsed.data.title ?? diagram.title,
          description: parsed.data.description ?? diagram.description,
          updatedAt: new Date(),
        })
        .where(eq(diagrams.id, diagramId));
    });

    const [savedDevices, savedLinks] = await Promise.all([
      db.select().from(devices).where(eq(devices.diagramId, diagramId)),
      db.select().from(links).where(eq(links.diagramId, diagramId)),
    ]);

    return NextResponse.json({
      devices: savedDevices,
      links: savedLinks,
    });
  } catch (error) {
    console.error('POST /api/diagrams/[id]/import failed:', error);
    return NextResponse.json(
      { error: 'Не удалось импортировать схему.' },
      { status: 500 }
    );
  }
}
