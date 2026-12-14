import type { RequestHandler } from '@sveltejs/kit';
import { handleTopicVote } from '$lib/services/forums/topicService';

export const POST: RequestHandler = async ({ request, params, locals }) => {
  if (!locals.user?.uid) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  // Ensure we have all required parameters
  if (!params.id) {
    return new Response('Topic ID is required', { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response('Invalid JSON payload', { status: 400 });
  }

  const vote_type =
    body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>).vote_type
      : undefined;

  if (vote_type !== 1 && vote_type !== -1) {
    return new Response('Invalid vote payload', { status: 400 });
  }

  try {
    const result = await handleTopicVote(params.id, locals.user.uid, vote_type);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (err) {
    console.error('Error processing vote:', err);
    return new Response('Failed to record vote', { status: 500 });
  }
};