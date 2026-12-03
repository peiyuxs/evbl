import { auth } from '@clerk/nextjs/server';
import Link from 'next/link';

export async function AdminButton() {
  const { sessionClaims } = await auth();

  // Hide completely for signed-out users and non-admins.
  if (sessionClaims?.metadata?.role !== 'admin') {
    return null;
  }

  return (
    <button className="hover:bg-button-light">
      <Link href="/admin">Admin</Link>
    </button>
  );
}