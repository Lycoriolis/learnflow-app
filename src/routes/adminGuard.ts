import { isRedirect, redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { adminAuth } from '$lib/server/firebaseAdmin';
import { verifyAdminServer } from '$lib/services/adminService.server';

/**
 * Server-side guard for admin routes
 * Use this in +page.server.ts or +layout.server.ts files
 */
export async function adminGuard(event: RequestEvent) {
  const session = event.cookies.get('session');

  // If no session, redirect to admin login
  if (!session) {
    throw redirect(303, '/admin/login');
  }

  try {
    // Cryptographically verify the Firebase session cookie and check revocation
    const decoded = await adminAuth.verifySessionCookie(session, true);

    // Check if the verified user has admin privileges
    const isAdmin = await verifyAdminServer(decoded.uid);

    if (!isAdmin) {
      // Clear invalid/non-admin session cookie and redirect to login
      event.cookies.delete('session', { path: '/' });
      throw redirect(303, '/admin/login');
    }

    // Allow access if admin
    return { userId: decoded.uid, isAdmin: true };
  } catch (error) {
    if (isRedirect(error)) {
      throw error;
    }

    console.error('Admin guard error:', error);
    event.cookies.delete('session', { path: '/' });
    throw redirect(303, '/admin/login');
  }
}