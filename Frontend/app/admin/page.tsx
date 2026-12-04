import { currentUser } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import { AdminDashboard } from './AdminDashboard';

export const instant = false;

export default async function AdminPage() {
  const user = await currentUser();
  const authLevel = Number(user?.publicMetadata.auth ?? 0);

  if (!user || !Number.isFinite(authLevel) || authLevel < 1) {
    notFound();
  }

  return <AdminDashboard />;
}