// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from './+server';
import { handleTopicVote } from '$lib/services/forums/topicService';

vi.mock('$lib/services/forums/topicService', () => ({
  handleTopicVote: vi.fn()
}));

const mockedHandleTopicVote = vi.mocked(handleTopicVote);

function createEvent({
  id = 'topic-123',
  body = JSON.stringify({ vote_type: 1 }),
  locals = { user: null, isAuthenticated: false }
}: {
  id?: string;
  body?: string;
  locals?: Record<string, unknown>;
} = {}) {
  return {
    params: id ? { id } : {},
    request: new Request(`http://localhost/api/forum/topics/${id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body
    }),
    locals
  } as unknown as Parameters<typeof POST>[0];
}

describe('POST /api/forum/topics/[id]/vote', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 Unauthorized when locals.user is missing', async () => {
    const response = await POST(
      createEvent({
        body: JSON.stringify({ user_id: 'attacker-uid', vote_type: 1 }),
        locals: { user: null, isAuthenticated: false }
      })
    );

    expect(response.status).toBe(401);
    expect(response.headers.get('Content-Type')).toContain('application/json');
    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
    expect(mockedHandleTopicVote).not.toHaveBeenCalled();
  });

  it('returns 401 Unauthorized when locals.user.uid is empty', async () => {
    const response = await POST(
      createEvent({
        locals: { user: { uid: '' }, isAuthenticated: true }
      })
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
    expect(mockedHandleTopicVote).not.toHaveBeenCalled();
  });

  it('ignores client-supplied user_id and passes locals.user.uid to handleTopicVote', async () => {
    mockedHandleTopicVote.mockResolvedValueOnce({ success: true, currentVotes: 5 });

    const response = await POST(
      createEvent({
        id: 'topic-42',
        body: JSON.stringify({ user_id: 'spoofed-user', vote_type: 1 }),
        locals: { user: { uid: 'verified-uid' }, isAuthenticated: true }
      })
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true, currentVotes: 5 });
    expect(mockedHandleTopicVote).toHaveBeenCalledTimes(1);
    expect(mockedHandleTopicVote).toHaveBeenCalledWith('topic-42', 'verified-uid', 1);
  });

  it('accepts vote_type -1 without user_id in request body', async () => {
    mockedHandleTopicVote.mockResolvedValueOnce({ success: true, currentVotes: 3 });

    const response = await POST(
      createEvent({
        id: 'topic-42',
        body: JSON.stringify({ vote_type: -1 }),
        locals: { user: { uid: 'verified-uid' }, isAuthenticated: true }
      })
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true, currentVotes: 3 });
    expect(mockedHandleTopicVote).toHaveBeenCalledWith('topic-42', 'verified-uid', -1);
  });

  it('returns 400 for invalid JSON body instead of 500', async () => {
    const response = await POST(
      createEvent({
        body: 'not-valid-json',
        locals: { user: { uid: 'verified-uid' }, isAuthenticated: true }
      })
    );

    expect(response.status).toBe(400);
    expect(mockedHandleTopicVote).not.toHaveBeenCalled();
  });

  it('returns 400 when vote_type is missing or invalid', async () => {
    for (const payload of [{}, { vote_type: 0 }, { vote_type: 2 }, { vote_type: '1' }]) {
      const response = await POST(
        createEvent({
          body: JSON.stringify(payload),
          locals: { user: { uid: 'verified-uid' }, isAuthenticated: true }
        })
      );

      expect(response.status).toBe(400);
    }

    expect(mockedHandleTopicVote).not.toHaveBeenCalled();
  });

  it('returns 400 when topic id param is missing', async () => {
    const response = await POST(
      createEvent({
        id: '',
        locals: { user: { uid: 'verified-uid' }, isAuthenticated: true }
      })
    );

    expect(response.status).toBe(400);
    expect(mockedHandleTopicVote).not.toHaveBeenCalled();
  });
});
