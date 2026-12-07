import { redirect } from 'next/navigation';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../../src/db/index.ts';
import {
  devices,
  diagramAccess,
  diagrams,
  links,
  users,
} from '../../src/db/schema.ts';
import { ensureSeeded } from '../../src/db/seed-data.ts';
import {
  canDeleteDiagram,
  canEditDiagram,
  canViewDiagram,
  getCurrentUser,
} from '../../lib/server-auth';
import { AppHeader } from '../../components/AppHeader';
import {
  DiagramsDashboard,
  type DiagramListItem,
} from '../../components/DiagramsDashboard';

export const dynamic = 'force-dynamic';

export default async function DiagramsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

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

  const visible = allDiagrams.filter((d) =>
    canViewDiagram(user, d.ownerId, accessMap.get(d.id) ?? null)
  );

  const ids = visible.map((d) => d.id);
  const deviceCountMap = new Map<number, number>();
  const linkCountMap = new Map<number, number>();

  if (ids.length > 0) {
    const [dCounts, lCounts] = await Promise.all([
      db
        .select({
          diagramId: devices.diagramId,
          count: sql<number>`count(*)::int`,
        })
        .from(devices)
        .where(inArray(devices.diagramId, ids))
        .groupBy(devices.diagramId),
      db
        .select({
          diagramId: links.diagramId,
          count: sql<number>`count(*)::int`,
        })
        .from(links)
        .where(inArray(links.diagramId, ids))
        .groupBy(links.diagramId),
    ]);

    for (const r of dCounts) deviceCountMap.set(r.diagramId, r.count);
    for (const r of lCounts) linkCountMap.set(r.diagramId, r.count);
  }

  const initialDiagrams: DiagramListItem[] = visible.map((d) => {
    const accessLevel = accessMap.get(d.id) ?? null;
    return {
      ...d,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
      devicesCount: deviceCountMap.get(d.id) ?? 0,
      linksCount: linkCountMap.get(d.id) ?? 0,
      canEdit: canEditDiagram(user, d.ownerId, accessLevel),
      canDelete: canDeleteDiagram(user, d.ownerId),
    };
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <AppHeader user={user} />
      <DiagramsDashboard userRole={user.role} initialDiagrams={initialDiagrams} />
    </div>
  );
}
