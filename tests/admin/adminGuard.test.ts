import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isRedirect } from '@sveltejs/kit';

const { verifySessionCookieMock, verifyAdminServerMock } = vi.hoisted(() => ({
  verifySessionCookieMock: vi.fn(),
  verifyAdminServerMock: vi.fn()
}));

vi.mock('$lib/server/firebaseAdmin', () => ({
  adminAuth: {
    verifySessionCookie: verifySessionCookieMock
  }
}));

vi.mock('$lib/services/adminService.server', () => ({
  verifyAdminServer: verifyAdminServerMock
}));

import { adminGuard } from '../../src/routes/adminGuard';

function createMockEvent(sessionCookie?: string) {
  const cookies = {
    get: vi.fn((name: string) => (name === 'session' ? sessionCookie : undefined)),
    delete: vi.fn()
  };

  return {
    cookies,
    url: new URL('http://localhost/admin/courses')
  } as any;
}

describe('adminGuard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects with HTTP 303 to /admin/login when session cookie is missing', async () => {
    const event = createMockEvent(undefined);

    let thrown: unknown;
    try {
      await adminGuard(event);
    } catch (err) {
      thrown = err;
    }

    expect(isRedirect(thrown)).toBe(true);
    expect((thrown as any).status).toBe(303);
    expect((thrown as any).location).toBe('/admin/login');
    expect(verifySessionCookieMock).not.toHaveBeenCalled();
    expect(verifyAdminServerMock).not.toHaveBeenCalled();
  });

  it('allows access when session cookie is cryptographically valid and user is admin', async () => {
    verifySessionCookieMock.mockResolvedValueOnce({ uid: 'admin-uid-123' });
    verifyAdminServerMock.mockResolvedValueOnce(true);

    const event = createMockEvent('signed.firebase.session.cookie');
    const result = await adminGuard(event);

    expect(verifySessionCookieMock).toHaveBeenCalledWith('signed.firebase.session.cookie', true);
    expect(verifyAdminServerMock).toHaveBeenCalledWith('admin-uid-123');
    expect(result).toEqual({ userId: 'admin-uid-123', isAdmin: true });
    expect(event.cookies.delete).not.toHaveBeenCalled();
  });

  it('rejects unsigned raw UID cookie, deletes it, and redirects to /admin/login without calling verifyAdminServer', async () => {
    verifySessionCookieMock.mockRejectedValueOnce(
      new Error('Firebase session cookie has invalid signature')
    );

    const event = createMockEvent('TEST_ADMIN_UID_MARKER');

    let thrown: unknown;
    try {
      await adminGuard(event);
    } catch (err) {
      thrown = err;
    }

    expect(verifySessionCookieMock).toHaveBeenCalledWith('TEST_ADMIN_UID_MARKER', true);
    expect(verifyAdminServerMock).not.toHaveBeenCalled();
    expect(event.cookies.delete).toHaveBeenCalledWith('session', { path: '/' });
    expect(isRedirect(thrown)).toBe(true);
    expect((thrown as any).status).toBe(303);
    expect((thrown as any).location).toBe('/admin/login');
  });

  it('rejects revoked session cookie, deletes it, and redirects to /admin/login', async () => {
    const revokedError = Object.assign(new Error('Session cookie has been revoked'), {
      code: 'auth/session-cookie-revoked'
    });
    verifySessionCookieMock.mockRejectedValueOnce(revokedError);

    const event = createMockEvent('revoked.session.cookie');

    let thrown: unknown;
    try {
      await adminGuard(event);
    } catch (err) {
      thrown = err;
    }

    expect(verifySessionCookieMock).toHaveBeenCalledWith('revoked.session.cookie', true);
    expect(verifyAdminServerMock).not.toHaveBeenCalled();
    expect(event.cookies.delete).toHaveBeenCalledWith('session', { path: '/' });
    expect(isRedirect(thrown)).toBe(true);
    expect((thrown as any).status).toBe(303);
    expect((thrown as any).location).toBe('/admin/login');
  });

  it('rejects valid session cookie belonging to a non-admin user, deletes it, and re-throws redirect cleanly', async () => {
    verifySessionCookieMock.mockResolvedValueOnce({ uid: 'regular-user-456' });
    verifyAdminServerMock.mockResolvedValueOnce(false);
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const event = createMockEvent('valid.nonadmin.session.cookie');

    let thrown: unknown;
    try {
      await adminGuard(event);
    } catch (err) {
      thrown = err;
    }

    expect(verifySessionCookieMock).toHaveBeenCalledWith('valid.nonadmin.session.cookie', true);
    expect(verifyAdminServerMock).toHaveBeenCalledWith('regular-user-456');
    expect(event.cookies.delete).toHaveBeenCalledWith('session', { path: '/' });
    expect(isRedirect(thrown)).toBe(true);
    expect((thrown as any).status).toBe(303);
    expect((thrown as any).location).toBe('/admin/login');
    expect(consoleErrorSpy).not.toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });
});
