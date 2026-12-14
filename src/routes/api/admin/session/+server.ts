import { json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import type { RequestHandler } from './$types';
import { adminAuth } from '$lib/server/firebaseAdmin';
import { verifyAdminServer } from '$lib/services/adminService.server';

// 5-day session cookie lifetime (within Firebase's 14-day maximum)
const SESSION_EXPIRES_IN_MS = 1000 * 60 * 60 * 24 * 5;

export const POST: RequestHandler = async ({ request, cookies }) => {
  let idToken: unknown;

  try {
    const body = await request.json();
    idToken = body?.idToken;
  } catch {
    return json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (typeof idToken !== 'string' || idToken.trim().length === 0) {
    return json({ error: 'Missing or invalid ID token' }, { status: 400 });
  }

  try {
    // Verify the Firebase ID token and check for revocation
    const decoded = await adminAuth.verifyIdToken(idToken, true);

    // Confirm the authenticated user has admin privileges
    const isAdmin = await verifyAdminServer(decoded.uid);
    if (!isAdmin) {
      return json({ error: 'User is not authorized as an admin' }, { status: 403 });
    }

    // Mint a signed Firebase session cookie
    const sessionCookie = await adminAuth.createSessionCookie(idToken, {
      expiresIn: SESSION_EXPIRES_IN_MS
    });

    cookies.set('session', sessionCookie, {
      httpOnly: true,
      sameSite: 'lax',
      secure: !dev,
      path: '/',
      maxAge: Math.floor(SESSION_EXPIRES_IN_MS / 1000)
    });

    return json({ authenticated: true }, { status: 200 });
  } catch (error) {
    console.error('Failed to create admin session cookie:', error);
    return json({ error: 'Authentication failed' }, { status: 401 });
  }
};

export const DELETE: RequestHandler = async ({ cookies }) => {
  const session = cookies.get('session');

  if (session) {
    try {
      const decoded = await adminAuth.verifySessionCookie(session, true);
      await adminAuth.revokeRefreshTokens(decoded.uid);
    } catch (error) {
      console.error('Failed to revoke admin session on logout:', error);
    }
  }

  cookies.delete('session', { path: '/' });

  return json({ authenticated: false }, { status: 200 });
};
