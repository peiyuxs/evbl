"use client";

import { useUser } from '@clerk/nextjs';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function AdminButton({ className = 'px-3 py-2' }: { className?: string }) {
  const { isLoaded, user } = useUser();
  const pathname = usePathname();
  const authLevel = Number(user?.publicMetadata.auth ?? 0);

  if (!isLoaded || !user || !Number.isFinite(authLevel) || authLevel < 1) {
    return null;
  }

  const isCurrentPage = pathname === '/admin' || pathname.startsWith('/admin/');
  const appearance = isCurrentPage
    ? 'bg-button-light text-black'
    : 'bg-button-dark text-white hover:bg-button-light hover:text-black';

  return (
    <Link aria-current={isCurrentPage ? 'page' : undefined} className={`rounded-lg ${className} ${appearance}`} href="/admin">
      Admin
    </Link>
  );
}