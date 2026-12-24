// @vitest-environment node

import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { z } from 'zod';
import { genericResponse } from '@/shared/contracts';
import { confirmCommand, HttpClientManager } from '@/shared/http';
import { createRunHistoryLoader } from '@/modules/core/agents/agent-command-api';
import { executePrompt } from '@/modules/core/ai/ai-api';

const origin = 'http://localhost';
const handlers = setupServer();
beforeAll(() => handlers.listen({ onUnhandledRequest: 'error' }));
afterEach(() => handlers.resetHandlers());
afterAll(() => handlers.close());

function client(csrf?: string, unauthorized = vi.fn()) {
  return new HttpClientManager(() => csrf, unauthorized,
    (input, init) => fetch(new URL(String(input), origin), init));
}

it('preserves a 64-bit integer returned by a canonical service route', async () => {
  handlers.use(http.get(origin + '/api/jsonobject/getjsonobject', () =>
    new HttpResponse('{"id":9223372036854775807,"typeId":7}', { headers: { 'Content-Type': 'application/json' } })));
  const result = await client().json('/api/jsonobject/getjsonobject', z.object({ id: z.string(), typeId: z.number() }),
    { exactIntegerFields: ['id'] });
  expect(result).toEqual({ id: '9223372036854775807', typeId: 7 });
});

it('adds CSRF and multipart fields to the same-origin modifying request', async () => {
  handlers.use(http.post(origin + '/api/userservice/saveuserpreferencesweb', async ({ request }) => {
    expect(request.headers.get('X-DCP-CSRF')).toBe('fixture-token');
    const body = await request.formData();
    expect(body.get('userPreferences')).toBe('{"language":"en-US"}');
    return HttpResponse.json({ success: true });
  }));
  const body = new FormData();
  body.set('userPreferences', '{"language":"en-US"}');
  const response = await client('fixture-token').json('/api/userservice/saveuserpreferencesweb',
    genericResponse, { method: 'POST', body });
  expect(confirmCommand(response).success).toBe(true);
});

it('clears local authority on protected authentication failure', async () => {
  const expired = vi.fn();
  handlers.use(http.get(origin + '/api/userservice/getuser', () => HttpResponse.json({}, { status: 401 })));
  await expect(client('fixture-token', expired).json('/api/userservice/getuser', genericResponse)).rejects.toMatchObject({ status: 401 });
  expect(expired).toHaveBeenCalledOnce();
});

it('rejects modifying requests with no CSRF before transport', async () => {
  await expect(client().json('/api/userservice/saveuser', genericResponse, { method: 'POST' }))
    .rejects.toMatchObject({ status: 401 });
});

it('retains the service message when optional exception fields are null', async () => {
  handlers.use(http.get(origin + '/api/userservice/getuser', () => HttpResponse.json({
    errorCode: null, message: null, correlationId: null, userFriendlyMessage: 'Record unavailable.',
  }, { status: 400 })));
  await expect(client('fixture-token').json('/api/userservice/getuser', genericResponse))
    .rejects.toMatchObject({ status: 400, info: { userFriendlyMessage: 'Record unavailable.' } });
});

it('allows Execute Prompt to finish after the standard request timeout', async () => {
  vi.useFakeTimers();
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(milliseconds => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), milliseconds);
    return controller.signal;
  });

  try {
    const transport = vi.fn<typeof fetch>((_input, options) => new Promise((resolve, reject) => {
      const signal = options?.signal;
      const response = setTimeout(() => resolve(Response.json({
        outcome: 'succeeded',
        response: 'Fixture response',
        provider: 'Fixture',
        model: 'Fixture model',
        totalDurationMs: 25_000,
        modelDurationMs: 24_000,
        traceId: 'fixture-trace',
      })), 25_000);
      signal?.addEventListener('abort', () => {
        clearTimeout(response);
        reject(signal.reason);
      }, { once: true });
    }));
    const slowClient = new HttpClientManager(() => 'fixture-token', vi.fn(), transport);
    const prompt = executePrompt(slowClient, 1, 'Fixture prompt');
    const standard = slowClient.json('/api/aiframework/getpromptexecutionoptions', z.unknown());
    const checks = Promise.allSettled([
      expect(prompt).resolves.toMatchObject({ response: 'Fixture response', totalDurationMs: '25000' }),
      expect(standard).rejects.toMatchObject({ kind: 'timeout' }),
    ]);
    await vi.advanceTimersByTimeAsync(25_000);
    for (const check of await checks) {
      if (check.status === 'rejected') throw check.reason;
    }
    expect(timeout.mock.calls).toEqual([[60_000], [20_000]]);
    expect(transport).toHaveBeenCalledTimes(2);
  } finally {
    timeout.mockRestore();
    vi.useRealTimers();
  }
});

it('recovers run history across pages, duplicate delivery and a late commit using exact event IDs', async () => {
  const observed: (string | null)[] = [];
  const stamp = '2026-12-19T10:00:00Z';
  const event = (eventId: string) => ({ eventId, stateRevision: '5', eventType: 'CodingProgress', occurredAtUtc: stamp });
  const first = event('9007199254740992');
  const second = event('9007199254740993');
  const third = event('9007199254740994');
  const pages = [
    { history: [first], historyCursor: first.eventId + ':1' },
    { history: [second, first], historyCursor: second.eventId + ':2', hasMoreEvents: true },
    { history: [third], historyCursor: third.eventId + ':3' },
    { history: [third, second, first, event('9')], historyCursor: third.eventId + ':4', historyReset: true },
  ];
  handlers.use(http.get(origin + '/api/agent/getagentcommand', ({ request }) => {
    observed.push(new URL(request.url).searchParams.get('historyCursor'));
    return HttpResponse.json({
      run: { runId: '8', state: 'Running', stateRevision: '5', acceptedAtUtc: stamp }, ...pages.shift(),
    });
  }));
  const read = createRunHistoryLoader(client(), '8');
  const { signal } = new AbortController();
  await read(signal);
  expect((await read(signal)).history.map(item => item.eventId)).toEqual([third.eventId, second.eventId, first.eventId]);
  expect((await read(signal)).history.map(item => item.eventId)).toEqual([third.eventId, second.eventId, first.eventId, '9']);
  expect(observed).toEqual([null, first.eventId + ':1', second.eventId + ':2', third.eventId + ':3']);
});

it('recovers coding activity older than the initial history page', async () => {
  const requests: (string | null)[] = [];
  const stamp = '2026-12-19T10:00:00Z';
  const event = (eventId: string, reasonCode: string) => ({
    eventId, reasonCode, eventType: 'CodingProgress', occurredAtUtc: stamp, stateRevision: '3',
  });
  const start = event('1', 'CodexCommandStarted.1');
  const end = event('2', 'CodexCommandFailed.1');
  handlers.use(http.get(origin + '/api/agent/getagentcommand', ({ request }) => {
    const cursor = new URL(request.url).searchParams.get('historyCursor');
    requests.push(cursor);
    return HttpResponse.json({
      run: { runId: '8', state: 'Running', commandType: 'CodingCommand', stateRevision: '3', acceptedAtUtc: stamp },
      history: cursor === null ? [end] : cursor === '0:0' ? [start] : [end],
      historyCursor: cursor === '0:0' ? '1:1' : '2:2', hasMoreEvents: cursor === '0:0',
    });
  }));
  const detail = await createRunHistoryLoader(client(), '8')(new AbortController().signal);
  expect(detail.history).toEqual([end, start]);
  expect(requests).toEqual([null, '0:0', '1:1']);
});

it('keeps the last complete run checkpoint when a catch-up page fails', async () => {
  const observed: (string | null)[] = [];
  const stamp = '2026-12-19T10:00:00Z';
  handlers.use(http.get(origin + '/api/agent/getagentcommand', ({ request }) => {
    observed.push(new URL(request.url).searchParams.get('historyCursor'));
    const page = observed.length;
    if (page === 3) return HttpResponse.json({ invalid: true });
    const eventId = String(page === 4 ? 2 : page);
    return HttpResponse.json({
      run: { runId: '8', state: 'Running', stateRevision: '5', acceptedAtUtc: stamp },
      history: [{ eventId, stateRevision: '5', eventType: 'Running', occurredAtUtc: stamp }],
      historyCursor: eventId + ':' + eventId, hasMoreEvents: page === 2,
    });
  }));
  const read = createRunHistoryLoader(client(), '8');
  const { signal } = new AbortController();
  await read(signal);
  await expect(read(signal)).rejects.toThrow();
  expect((await read(signal)).history.map(item => item.eventId)).toEqual(['2', '1']);
  expect(observed).toEqual([null, '1:1', '2:2', '1:1']);
});
