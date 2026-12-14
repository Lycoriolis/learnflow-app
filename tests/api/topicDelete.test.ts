// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockDeleteTopic = vi.fn();
const mockVerifyAdminServer = vi.fn();
const mockVerifyIdToken = vi.fn();
const mockCsrfProtect = vi.fn(({ event, resolve }: any) => resolve(event));

vi.mock('$lib/server/database', () => ({
    deleteTopic: (...args: unknown[]) => mockDeleteTopic(...args)
}));

vi.mock('$lib/services/adminService.server', () => ({
    verifyAdminServer: (...args: unknown[]) => mockVerifyAdminServer(...args)
}));

vi.mock('$lib/server/firebaseAdmin', () => ({
    adminAuth: {
        verifyIdToken: (...args: unknown[]) => mockVerifyIdToken(...args)
    },
    adminDb: {}
}));

vi.mock('../../src/routes/api/csrfMiddleware.server.js', () => ({
    csrfProtect: (args: any) => mockCsrfProtect(args)
}));

import { DELETE } from '../../src/routes/api/topic/[id]/+server';
import { handle } from '../../src/hooks.server';

describe('DELETE /api/topic/[id]', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('returns 401 when request is unauthenticated', async () => {
        const response = await DELETE({
            params: { id: 'topic-123' },
            locals: { user: null, isAuthenticated: false }
        } as any);

        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({ error: 'Unauthorized' });
        expect(mockVerifyAdminServer).not.toHaveBeenCalled();
        expect(mockDeleteTopic).not.toHaveBeenCalled();
    });

    it('returns 403 when authenticated user is not an admin', async () => {
        mockVerifyAdminServer.mockResolvedValue(false);

        const response = await DELETE({
            params: { id: 'topic-123' },
            locals: { user: { uid: 'regular-user' }, isAuthenticated: true }
        } as any);

        expect(response.status).toBe(403);
        expect(await response.json()).toEqual({ error: 'Forbidden' });
        expect(mockVerifyAdminServer).toHaveBeenCalledWith('regular-user');
        expect(mockDeleteTopic).not.toHaveBeenCalled();
    });

    it.each(['', '   ', 'topics/other', '../other', '.', '..'])(
        'returns 400 for invalid topicId "%s"',
        async (invalidId) => {
            mockVerifyAdminServer.mockResolvedValue(true);

            const response = await DELETE({
                params: { id: invalidId },
                locals: { user: { uid: 'admin-user' }, isAuthenticated: true }
            } as any);

            expect(response.status).toBe(400);
            expect(await response.json()).toEqual({ error: 'Invalid topicId' });
            expect(mockDeleteTopic).not.toHaveBeenCalled();
        }
    );

    it('returns 200 and deletes topic for authenticated admin with valid topicId', async () => {
        mockVerifyAdminServer.mockResolvedValue(true);
        mockDeleteTopic.mockResolvedValue(undefined);

        const response = await DELETE({
            params: { id: 'topic-123' },
            locals: { user: { uid: 'admin-user' }, isAuthenticated: true }
        } as any);

        expect(response.status).toBe(200);
        expect(await response.text()).toBe('Topic deleted');
        expect(mockVerifyAdminServer).toHaveBeenCalledWith('admin-user');
        expect(mockDeleteTopic).toHaveBeenCalledWith('topic-123');
    });
});

describe('hooks.server.ts /api/topic protection', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('rejects unauthenticated DELETE /api/topic/[id] with 401 before reaching route handler', async () => {
        const resolve = vi.fn().mockResolvedValue(new Response('Topic deleted', { status: 200 }));
        const event = {
            url: new URL('http://127.0.0.1/api/topic/TEST_TOPIC_MARKER'),
            request: new Request('http://127.0.0.1/api/topic/TEST_TOPIC_MARKER', {
                method: 'DELETE'
            }),
            locals: { user: null, isAuthenticated: false }
        } as any;

        const response = await handle({ event, resolve });

        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({ error: 'Unauthorized' });
        expect(resolve).not.toHaveBeenCalled();
    });
});
