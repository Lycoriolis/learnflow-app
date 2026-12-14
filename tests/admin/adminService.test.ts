import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  signInWithEmailAndPasswordMock,
  signOutMock,
  getAuthMock,
  getDocMock,
  docMock,
  secureFetchMock
} = vi.hoisted(() => ({
  signInWithEmailAndPasswordMock: vi.fn(),
  signOutMock: vi.fn(),
  getAuthMock: vi.fn(() => ({ name: 'mock-auth' })),
  getDocMock: vi.fn(),
  docMock: vi.fn(() => 'mock-doc-ref'),
  secureFetchMock: vi.fn()
}));

vi.mock('firebase/auth', () => ({
  getAuth: getAuthMock,
  signInWithEmailAndPassword: signInWithEmailAndPasswordMock,
  signOut: signOutMock
}));

vi.mock('firebase/firestore', () => ({
  doc: docMock,
  getDoc: getDocMock
}));

vi.mock('$lib/firebase', () => ({
  db: {}
}));

vi.mock('$lib/firebase/databaseUtils', () => ({
  queryDocuments: vi.fn()
}));

vi.mock('$lib/utils/secureFetch', () => ({
  secureFetch: secureFetchMock
}));

import { adminLogin, adminLogout } from '../../src/lib/services/adminService';

describe('adminService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exchanges Firebase ID token at POST /api/admin/session during adminLogin', async () => {
    const getIdTokenMock = vi.fn().mockResolvedValueOnce('fresh-id-token');
    signInWithEmailAndPasswordMock.mockResolvedValueOnce({
      user: { uid: 'admin-1', getIdToken: getIdTokenMock }
    });
    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ role: 'admin' })
    });
    secureFetchMock.mockResolvedValueOnce({
      status: 200,
      data: { authenticated: true }
    });

    const credential = await adminLogin('admin@example.com', 'secret');

    expect(credential.user.uid).toBe('admin-1');
    expect(getIdTokenMock).toHaveBeenCalledWith(true);
    expect(secureFetchMock).toHaveBeenCalledWith('/api/admin/session', {
      method: 'POST',
      body: JSON.stringify({ idToken: 'fresh-id-token' })
    });
    expect(signOutMock).not.toHaveBeenCalled();
  });

  it('signs out client and throws if POST /api/admin/session fails', async () => {
    const getIdTokenMock = vi.fn().mockResolvedValueOnce('fresh-id-token');
    signInWithEmailAndPasswordMock.mockResolvedValueOnce({
      user: { uid: 'admin-1', getIdToken: getIdTokenMock }
    });
    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ role: 'admin' })
    });
    secureFetchMock.mockResolvedValueOnce({
      status: 403,
      data: { error: 'User is not authorized as an admin' }
    });

    await expect(adminLogin('admin@example.com', 'secret')).rejects.toThrow(
      'User is not authorized as an admin'
    );
    expect(signOutMock).toHaveBeenCalledTimes(1);
  });

  it('calls DELETE /api/admin/session and signs out client on adminLogout', async () => {
    secureFetchMock.mockResolvedValueOnce({
      status: 200,
      data: { authenticated: false }
    });

    await adminLogout();

    expect(secureFetchMock).toHaveBeenCalledWith('/api/admin/session', {
      method: 'DELETE'
    });
    expect(signOutMock).toHaveBeenCalledTimes(1);
  });
});
