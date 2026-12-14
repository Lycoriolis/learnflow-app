import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  verifyIdTokenMock,
  createSessionCookieMock,
  verifySessionCookieMock,
  revokeRefreshTokensMock,
  verifyAdminServerMock
} = vi.hoisted(() => ({
  verifyIdTokenMock: vi.fn(),
  createSessionCookieMock: vi.fn(),
  verifySessionCookieMock: vi.fn(),
  revokeRefreshTokensMock: vi.fn(),
  verifyAdminServerMock: vi.fn()
}));

vi.mock('$app/environment', () => ({
  dev: false
}));

vi.mock('$lib/server/firebaseAdmin', () => ({
  adminAuth: {
    verifyIdToken: verifyIdTokenMock,
    createSessionCookie: createSessionCookieMock,
    verifySessionCookie: verifySessionCookieMock,
    revokeRefreshTokens: revokeRefreshTokensMock
  }
}));

vi.mock('$lib/services/adminService.server', () => ({
  verifyAdminServer: verifyAdminServerMock
}));

import { POST, DELETE } from '../../src/routes/api/admin/session/+server';

function createCookiesMock(initialSession?: string) {
  return {
    get: vi.fn((name: string) => (name === 'session' ? initialSession : undefined)),
    set: vi.fn(),
    delete: vi.fn()
  };
}

describe('/api/admin/session', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST', () => {
    it('verifies ID token, confirms admin role, mints session cookie, and sets HttpOnly cookie', async () => {
      verifyIdTokenMock.mockResolvedValueOnce({ uid: 'admin-uid-1' });
      verifyAdminServerMock.mockResolvedValueOnce(true);
      createSessionCookieMock.mockResolvedValueOnce('signed-session-cookie-value');

      const cookies = createCookiesMock();
      const request = new Request('http://localhost/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: 'valid-firebase-id-token' })
      });

      const response = await POST({ request, cookies } as any);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body).toEqual({ authenticated: true });
      expect(verifyIdTokenMock).toHaveBeenCalledWith('valid-firebase-id-token', true);
      expect(verifyAdminServerMock).toHaveBeenCalledWith('admin-uid-1');
      expect(createSessionCookieMock).toHaveBeenCalledWith('valid-firebase-id-token', {
        expiresIn: 1000 * 60 * 60 * 24 * 5
      });
      expect(cookies.set).toHaveBeenCalledWith('session', 'signed-session-cookie-value', {
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        path: '/',
        maxAge: 60 * 60 * 24 * 5
      });
    });

    it('returns 403 and does not set cookie when user is not an admin', async () => {
      verifyIdTokenMock.mockResolvedValueOnce({ uid: 'regular-user-1' });
      verifyAdminServerMock.mockResolvedValueOnce(false);

      const cookies = createCookiesMock();
      const request = new Request('http://localhost/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: 'non-admin-id-token' })
      });

      const response = await POST({ request, cookies } as any);
      const body = await response.json();

      expect(response.status).toBe(403);
      expect(body).toEqual({ error: 'User is not authorized as an admin' });
      expect(createSessionCookieMock).not.toHaveBeenCalled();
      expect(cookies.set).not.toHaveBeenCalled();
    });

    it('returns 401 without leaking verification details when ID token is invalid or revoked', async () => {
      verifyIdTokenMock.mockRejectedValueOnce(
        new Error('auth/id-token-revoked: sensitive internal details')
      );

      const cookies = createCookiesMock();
      const request = new Request('http://localhost/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: 'revoked-or-unsigned-token' })
      });

      const response = await POST({ request, cookies } as any);
      const body = await response.json();

      expect(response.status).toBe(401);
      expect(body).toEqual({ error: 'Authentication failed' });
      expect(JSON.stringify(body)).not.toContain('sensitive internal details');
      expect(cookies.set).not.toHaveBeenCalled();
    });

    it('returns 400 when idToken is missing or empty', async () => {
      const cookies = createCookiesMock();
      const request = new Request('http://localhost/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: '' })
      });

      const response = await POST({ request, cookies } as any);

      expect(response.status).toBe(400);
      expect(verifyIdTokenMock).not.toHaveBeenCalled();
      expect(cookies.set).not.toHaveBeenCalled();
    });

    it('returns 400 when request body is invalid JSON', async () => {
      const cookies = createCookiesMock();
      const request = new Request('http://localhost/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: 'not-json'
      });

      const response = await POST({ request, cookies } as any);

      expect(response.status).toBe(400);
      expect(verifyIdTokenMock).not.toHaveBeenCalled();
    });
  });

  describe('DELETE', () => {
    it('verifies session cookie, revokes refresh tokens, and deletes session cookie', async () => {
      verifySessionCookieMock.mockResolvedValueOnce({ uid: 'admin-uid-1' });
      revokeRefreshTokensMock.mockResolvedValueOnce(undefined);

      const cookies = createCookiesMock('active-session-cookie');
      const response = await DELETE({ cookies } as any);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body).toEqual({ authenticated: false });
      expect(verifySessionCookieMock).toHaveBeenCalledWith('active-session-cookie', true);
      expect(revokeRefreshTokensMock).toHaveBeenCalledWith('admin-uid-1');
      expect(cookies.delete).toHaveBeenCalledWith('session', { path: '/' });
    });

    it('still deletes session cookie when session is invalid or already revoked', async () => {
      verifySessionCookieMock.mockRejectedValueOnce(new Error('Token revoked'));

      const cookies = createCookiesMock('expired-session-cookie');
      const response = await DELETE({ cookies } as any);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body).toEqual({ authenticated: false });
      expect(revokeRefreshTokensMock).not.toHaveBeenCalled();
      expect(cookies.delete).toHaveBeenCalledWith('session', { path: '/' });
    });
  });
});
