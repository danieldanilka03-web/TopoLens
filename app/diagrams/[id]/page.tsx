import { notFound, redirect } from 'next/navigation';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../../../src/db/index.ts';
import {
  analysisReports,
  deviceTypes,
  devices,
  diagramAccess,
  diagrams,
  links,
  users,
} from '../../../src/db/schema.ts';
import {
  canDeleteDiagram,
  canEditDiagram,
  canViewDiagram,
  getCurrentUser,
} from '../../../lib/server-auth';
import type { TopologyAnalysisReport } from '../../../lib/topology-analysis';
import { TopologyEditor } from '../../../components/editor/TopologyEditor';

export const dynamic = 'force-dynamic';

export default async function DiagramEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { id } = await params;
  const diagramId = Number(id);
  if (!Number.isInteger(diagramId) || diagramId <= 0) {
    notFound();
  }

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

  if (!diagram) {
    notFound();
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

  const accessLevel = access?.accessLevel ?? null;
  if (!canViewDiagram(user, diagram.ownerId, accessLevel)) {
    redirect('/403');
  }

  const [diagramDevices, diagramLinks, catalogTypes, latestReports] =
    await Promise.all([
      db.select().from(devices).where(eq(devices.diagramId, diagramId)),
      db.select().from(links).where(eq(links.diagramId, diagramId)),
      db.select().from(deviceTypes).orderBy(asc(deviceTypes.id)),
      db
        .select()
        .from(analysisReports)
        .where(eq(analysisReports.diagramId, diagramId))
        .orderBy(desc(analysisReports.createdAt))
        .limit(1),
    ]);

  const initialDiagram = {
    ...diagram,
    createdAt: diagram.createdAt.toISOString(),
    updatedAt: diagram.updatedAt.toISOString(),
    canEdit: canEditDiagram(user, diagram.ownerId, accessLevel),
    canDelete: canDeleteDiagram(user, diagram.ownerId),
  };

  return (
    <TopologyEditor
      user={user}
      initialDiagram={initialDiagram}
      initialDevices={diagramDevices}
      initialLinks={diagramLinks}
      deviceTypes={catalogTypes}
      initialReport={
        (latestReports[0]?.result as unknown as TopologyAnalysisReport) ?? null
      }
    />
  );
}
