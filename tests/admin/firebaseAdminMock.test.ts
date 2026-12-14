import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('firebaseAdmin development mock', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    delete process.env.FIREBASE_ADMIN_PRIVATE_KEY;
    process.env.NODE_ENV = 'development';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('rejects unsigned or non-JWT values instead of silently succeeding', async () => {
    const { adminAuth } = await import('../../src/lib/server/firebaseAdmin');

    await expect(adminAuth.verifySessionCookie('TEST_ADMIN_UID_MARKER', true)).rejects.toThrow(
      /Firebase Admin SDK is not initialized/
    );
    await expect(adminAuth.verifyIdToken('unsigned-token', true)).rejects.toThrow(
      /Firebase Admin SDK is not initialized/
    );
    await expect(
      adminAuth.createSessionCookie('unsigned-token', { expiresIn: 3600000 })
    ).rejects.toThrow(/Firebase Admin SDK is not initialized/);
    await expect(adminAuth.revokeRefreshTokens('admin-uid')).rejects.toThrow(
      /Firebase Admin SDK is not initialized/
    );
  });
});
