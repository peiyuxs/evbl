import { clerkClient, clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const isAdminRoute = createRouteMatcher(['/admin', '/admin/:path*']);

export const proxy = clerkMiddleware(async (auth, req) => {
  if (isAdminRoute(req)) {
    const { userId } = await auth();
    if (!userId) {
      return new NextResponse(null, { status: 404 });
    }

    const clerk = await clerkClient();
    const user = await clerk.users.getUser(userId);
    const authLevel = Number(user.publicMetadata.auth ?? 0);

    // If the user is not an admin, return a raw 404.
    // This hides the existence of /admin completely.
    if (!Number.isFinite(authLevel) || authLevel < 1) {
      return new NextResponse(null, { status: 404 });
    }
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};