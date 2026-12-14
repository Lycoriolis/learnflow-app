// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Handle } from '@sveltejs/kit';

const { mockCsrfProtect, mockAuthMiddleware, mockRequireAuth } = vi.hoisted(() => ({
  mockCsrfProtect: vi.fn<Handle>(async ({ event, resolve }) => resolve(event)),
  mockAuthMiddleware: vi.fn<Handle>(async ({ event, resolve }) => resolve(event)),
  mockRequireAuth: vi.fn<Handle>(async ({ event, resolve }) => {
    if (!event.locals.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return resolve(event);
  })
}));

vi.mock('./routes/api/csrfMiddleware.server.js', () => ({
  csrfProtect: mockCsrfProtect
}));

vi.mock('./routes/api/authMiddleware.server.js', () => ({
  authMiddleware: mockAuthMiddleware,
  requireAuth: mockRequireAuth
}));

import { handle } from './hooks.server';

function createHookEvent(pathname: string, method: string, user: { uid: string } | null = null) {
  return {
    url: new URL(`http://localhost${pathname}`),
    request: new Request(`http://localhost${pathname}`, { method }),
    locals: { user, isAuthenticated: Boolean(user) }
  } as unknown as Parameters<typeof handle>[0]['event'];
}

describe('hooks.server handle middleware routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires authentication for POST /api/forum/topics/[id]/vote', async () => {
    const resolve = vi.fn(async () => new Response('ok', { status: 200 }));
    const response = await handle({
      event: createHookEvent('/api/forum/topics/topic-1/vote', 'POST', null),
      resolve
    });

    expect(mockCsrfProtect).toHaveBeenCalledTimes(1);
    expect(mockRequireAuth).toHaveBeenCalledTimes(1);
    expect(mockAuthMiddleware).not.toHaveBeenCalled();
    expect(response.status).toBe(401);
    expect(resolve).not.toHaveBeenCalled();
  });

  it('allows authenticated POST /api/forum/topics/[id]/vote through requireAuth', async () => {
    const resolve = vi.fn(async () => new Response('ok', { status: 200 }));
    const response = await handle({
      event: createHookEvent('/api/forum/topics/topic-1/vote', 'POST', { uid: 'user-1' }),
      resolve
    });

    expect(mockCsrfProtect).toHaveBeenCalledTimes(1);
    expect(mockRequireAuth).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(resolve).toHaveBeenCalledTimes(1);
  });

  it('requires authentication for other mutating /api/forum routes (PUT, DELETE)', async () => {
    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      vi.clearAllMocks();
      const resolve = vi.fn(async () => new Response('ok', { status: 200 }));
      const response = await handle({
        event: createHookEvent('/api/forum/topics/topic-1', method, null),
        resolve
      });

      expect(mockCsrfProtect).toHaveBeenCalledTimes(1);
      expect(mockRequireAuth).toHaveBeenCalledTimes(1);
      expect(mockAuthMiddleware).not.toHaveBeenCalled();
      expect(response.status).toBe(401);
    }
  });

  it('keeps public GET /api/forum routes accessible via optional authMiddleware', async () => {
    const resolve = vi.fn(async () => new Response('ok', { status: 200 }));
    const response = await handle({
      event: createHookEvent('/api/forum/topics/topic-1', 'GET', null),
      resolve
    });

    expect(mockCsrfProtect).toHaveBeenCalledTimes(1);
    expect(mockAuthMiddleware).toHaveBeenCalledTimes(1);
    expect(mockRequireAuth).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
    expect(resolve).toHaveBeenCalledTimes(1);
  });
});
