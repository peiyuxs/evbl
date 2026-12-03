import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';

export const instant = false;

export default async function AdminPage() {
  const { sessionClaims } = await auth();

  // Non‑admins get a 404 page (not a redirect).
  if (sessionClaims?.metadata?.role !== 'admin') {
    notFound();
  }

  return (
    <div style={{ padding: '2rem' }}>
      <h1>Admin Dashboard</h1>
      <p>
        Welcome, admin. This page is only visible to users whose{' '}
        <code>publicMetadata.role</code> is <code>"admin"</code>.
      </p>
    </div>
  );
}