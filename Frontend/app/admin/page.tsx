import { currentUser } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { AdminDashboard } from './AdminDashboard';

export const instant = false;
export const metadata: Metadata = {
  title: 'Admin | Electric Vehicle Battery Lifecycle Index',
  description: 'Manage policy records, account access, and locally saved project updates.',
};

export default async function AdminPage() {
  const user = await currentUser();
  const authLevel = Number(user?.publicMetadata.auth ?? 0);

  if (!user || !Number.isFinite(authLevel) || authLevel < 1) {
    notFound();
  }

  return <AdminDashboard />;
}