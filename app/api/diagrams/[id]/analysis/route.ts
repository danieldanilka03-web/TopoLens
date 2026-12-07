import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '../../../../../src/db/index.ts';
import {
  analysisReports,
  devices,
  diagramAccess,
  diagrams,
  links,
} from '../../../../../src/db/schema.ts';
import { canViewDiagram, requireApiAuth } from '../../../../../lib/server-auth';
import { analyzeTopology } from '../../../../../lib/topology-analysis';

async function handleAnalysis(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
  saveReport: boolean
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
        { error: 'Нет прав на просмотр анализа этой схемы.' },
        { status: 403 }
      );
    }

    const [diagramDevices, diagramLinks] = await Promise.all([
      db.select().from(devices).where(eq(devices.diagramId, diagramId)),
      db.select().from(links).where(eq(links.diagramId, diagramId)),
    ]);

    const report = analyzeTopology(diagramDevices, diagramLinks);

    if (saveReport && user.role !== 'viewer') {
      await db.insert(analysisReports).values({
        diagramId,
        createdBy: user.id,
        result: report as unknown as Record<string, unknown>,
      });
    }

    return NextResponse.json({ report });
  } catch (error) {
    console.error('Analysis route failed:', error);
    return NextResponse.json(
      { error: 'Не удалось выполнить анализ топологии.' },
      { status: 500 }
    );
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return handleAnalysis(req, context, false);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return handleAnalysis(req, context, true);
}
