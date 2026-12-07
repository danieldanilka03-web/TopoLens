import { NextRequest, NextResponse } from 'next/server';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../../../src/db/index.ts';
import {
  devices,
  diagramAccess,
  diagrams,
  links,
  users,
} from '../../../src/db/schema.ts';
import { ensureSeeded } from '../../../src/db/seed-data.ts';
import {
  canDeleteDiagram,
  canEditDiagram,
  canViewDiagram,
  requireApiAuth,
} from '../../../lib/server-auth';
import {
  diagramCreateSchema,
  diagramImportSchema,
  validateDiagramGraphIntegrity,
} from '../../../lib/validation';

export async function GET(req: NextRequest) {
  const authResult = await requireApiAuth(req);
  if (authResult.response) return authResult.response;
  const { user } = authResult;

  try {
    await ensureSeeded();

    const allDiagrams = await db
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
      .orderBy(desc(diagrams.updatedAt));

    const userAccessRows = await db
      .select()
      .from(diagramAccess)
      .where(eq(diagramAccess.userId, user.id));

    const accessMap = new Map(
      userAccessRows.map((a) => [a.diagramId, a.accessLevel])
    );

    const visibleDiagrams = allDiagrams.filter((d) =>
      canViewDiagram(user, d.ownerId, accessMap.get(d.id) ?? null)
    );

    const diagramIds = visibleDiagrams.map((d) => d.id);

    const deviceCountMap = new Map<number, number>();
    const linkCountMap = new Map<number, number>();

    if (diagramIds.length > 0) {
      const deviceCounts = await db
        .select({
          diagramId: devices.diagramId,
          count: sql<number>`count(*)::int`,
        })
        .from(devices)
        .where(inArray(devices.diagramId, diagramIds))
        .groupBy(devices.diagramId);

      for (const row of deviceCounts) {
        deviceCountMap.set(row.diagramId, row.count);
      }

      const linkCounts = await db
        .select({
          diagramId: links.diagramId,
          count: sql<number>`count(*)::int`,
        })
        .from(links)
        .where(inArray(links.diagramId, diagramIds))
        .groupBy(links.diagramId);

      for (const row of linkCounts) {
        linkCountMap.set(row.diagramId, row.count);
      }
    }

    const items = visibleDiagrams.map((d) => {
      const accessLevel = accessMap.get(d.id) ?? null;
      return {
        ...d,
        devicesCount: deviceCountMap.get(d.id) ?? 0,
        linksCount: linkCountMap.get(d.id) ?? 0,
        canEdit: canEditDiagram(user, d.ownerId, accessLevel),
        canDelete: canDeleteDiagram(user, d.ownerId),
      };
    });

    return NextResponse.json({ diagrams: items });
  } catch (error) {
    console.error('GET /api/diagrams failed:', error);
    return NextResponse.json(
      { error: 'Не удалось загрузить список схем.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const authResult = await requireApiAuth(req, ['admin', 'engineer']);
  if (authResult.response) return authResult.response;
  const { user } = authResult;

  try {
    const body = await req.json().catch(() => null);

    // Support creating a diagram directly from imported JSON payload
    if (body && Array.isArray(body.devices)) {
      const parsedImport = diagramImportSchema.safeParse(body);
      if (!parsedImport.success) {
        return NextResponse.json(
          {
            error:
              parsedImport.error.issues[0]?.message ||
              'Некорректный формат JSON схемы.',
          },
          { status: 400 }
        );
      }

      const integrity = validateDiagramGraphIntegrity(
        parsedImport.data.devices,
        parsedImport.data.links
      );
      if (!integrity.valid) {
        return NextResponse.json({ error: integrity.error }, { status: 400 });
      }

      const created = await db.transaction(async (tx) => {
        const [diag] = await tx
          .insert(diagrams)
          .values({
            ownerId: user.id,
            title: parsedImport.data.title || 'Импортированная схема',
            description: parsedImport.data.description || '',
          })
          .returning();

        const idRemap = new Map<string, string>();
        for (const dev of parsedImport.data.devices) {
          idRemap.set(dev.id, `d${diag.id}-${crypto.randomUUID().slice(0, 8)}`);
        }

        if (parsedImport.data.devices.length > 0) {
          await tx.insert(devices).values(
            parsedImport.data.devices.map((dev) => ({
              id: idRemap.get(dev.id)!,
              diagramId: diag.id,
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

        if (parsedImport.data.links.length > 0) {
          await tx.insert(links).values(
            parsedImport.data.links.map((l) => ({
              id: `d${diag.id}-l-${crypto.randomUUID().slice(0, 8)}`,
              diagramId: diag.id,
              sourceDeviceId: idRemap.get(l.sourceDeviceId)!,
              targetDeviceId: idRemap.get(l.targetDeviceId)!,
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

        return diag;
      });

      return NextResponse.json({ diagram: created }, { status: 201 });
    }

    const parsed = diagramCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || 'Укажите корректное название схемы.',
        },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(diagrams)
      .values({
        ownerId: user.id,
        title: parsed.data.title,
        description: parsed.data.description,
      })
      .returning();

    return NextResponse.json({ diagram: created }, { status: 201 });
  } catch (error) {
    console.error('POST /api/diagrams failed:', error);
    return NextResponse.json(
      { error: 'Не удалось создать схему.' },
      { status: 500 }
    );
  }
}
