import type { RequestHandler } from '@sveltejs/kit';
import { deleteTopic } from '$lib/server/database';
import { verifyAdminServer } from '$lib/services/adminService.server';

export const DELETE: RequestHandler = async ({ params, locals }) => {
    const userId = locals.user?.uid;
    if (!userId) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    const isAdmin = await verifyAdminServer(userId);
    if (!isAdmin) {
        return new Response(JSON.stringify({ error: 'Forbidden' }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    const topicId = params?.id?.trim();
    if (!topicId || topicId.includes('/') || topicId === '.' || topicId === '..') {
        return new Response(JSON.stringify({ error: 'Invalid topicId' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    await deleteTopic(topicId);
    return new Response('Topic deleted', { status: 200 });
};