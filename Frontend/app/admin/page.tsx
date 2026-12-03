import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import { AdminDashboard } from './AdminDashboard';

export const instant = false;

export default async function AdminPage() {
  const { sessionClaims } = await auth();

  // Non‑admins get a 404 page (not a redirect).
  if (sessionClaims?.metadata?.role !== 'admin') {
    notFound();
  }

  return <AdminDashboard />;
}