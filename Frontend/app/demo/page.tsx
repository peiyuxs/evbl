import { AdminButton } from '@/components/adminbutton';
import Link from 'next/link';

export const instant = false;

export default function DemoPage() {
  return (
    <div style={{ padding: '2rem' }}>
      <nav style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
        <Link href="/">Home</Link>
        <Link href="/demo">Demo</Link>
        <AdminButton />
      </nav>

      <h1>Demo Page</h1>
      <p>
        If you are signed in as an admin (i.e.,{' '}
        <code>publicMetadata.role === "admin"</code>), you will see an{' '}
        <strong>Admin</strong> link in the navbar above.
      </p>
      <p>
        Try visiting <code>/admin</code> directly. Non-admins and signed-out
        users will get a 404.
      </p>
    </div>
  );
}