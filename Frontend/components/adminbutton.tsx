'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';

export function AdminButton() {
  const pathname = usePathname();
  const { sessionClaims } = useAuth();

  // Hide completely for signed-out users and non-admins.
  if (sessionClaims?.metadata?.role !== 'admin') {
    return null;
  }

  const isActive = pathname === '/admin';

  return (
    <button className={`${isActive ? 'bg-button-light' : 'hover:bg-button-light'}`}>
      <Link href="/admin">Admin</Link>
    </button>
  );
}