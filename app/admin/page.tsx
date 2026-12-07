import { redirect } from 'next/navigation';
import { asc, desc } from 'drizzle-orm';
import { db } from '../../src/db/index.ts';
import { deviceTypes, users } from '../../src/db/schema.ts';
import { ensureSeeded } from '../../src/db/seed-data.ts';
import { getCurrentUser } from '../../lib/server-auth';
import { AppHeader } from '../../components/AppHeader';
import { AdminConsole } from '../../components/AdminConsole';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }
  if (user.role !== 'admin') {
    redirect('/403');
  }

  await ensureSeeded();

  const [allUsers, allDeviceTypes] = await Promise.all([
    db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt)),
    db.select().from(deviceTypes).orderBy(asc(deviceTypes.id)),
  ]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <AppHeader user={user} />
      <AdminConsole
        currentAdminId={user.id}
        initialUsers={allUsers.map((u) => ({
          ...u,
          createdAt: u.createdAt.toISOString(),
        }))}
        initialDeviceTypes={allDeviceTypes}
      />
    </div>
  );
}
