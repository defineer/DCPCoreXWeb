import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LiveUpdates } from '@/shared/live-updates';

type Observer = { next: (value: string) => void; error: () => void };
const mocks = vi.hoisted(() => {
  const open = vi.fn(async () => {});
  const stop = vi.fn(async () => {});
  const hubs: Hub[] = [];
  class Hub {
    state = 'Disconnected';
    closed = () => {};
    streams: { id: string; observer: Observer; dispose: () => void }[] = [];
    constructor() { hubs.push(this); }
    withUrl() { return this; }
    configureLogging() { return this; }
    build() { return this; }
    onclose(handler: () => void) { this.closed = handler; }
    async start() { await open(); this.state = 'Connected'; }
    stop = stop;
    stream(_method: string, id: string) {
      return { subscribe: (observer: Observer) => {
        const dispose = vi.fn();
        this.streams.push({ id, observer, dispose });
        return { dispose };
      } };
    }
  }
  return { hubs, Hub, open, stop };
});
vi.mock('@microsoft/signalr', () => ({
  HubConnectionBuilder: mocks.Hub, HubConnectionState: { Connected: 'Connected' },
  HttpTransportType: { WebSockets: 1 }, LogLevel: { None: 6 },
}));

beforeEach(() => {
  vi.useFakeTimers();
  mocks.hubs.length = 0;
  mocks.open.mockReset();
  mocks.stop.mockClear();
});
afterEach(() => { vi.useRealTimers(); });

const topic = { method: 'WatchRun', id: '9007199254740993' } as const;
it('shares the session connection, isolates page hints and releases the final listener', async () => {
  const live = new LiveUpdates('fixture');
  const first = vi.fn(), second = vi.fn(), other = vi.fn();
  const leave = live.subscribe(topic, first);
  const leaveAgain = live.subscribe(topic, second);
  const leaveOther = live.subscribe({ ...topic, id: '12' }, other);
  await vi.advanceTimersByTimeAsync(0);
  expect(mocks.hubs).toHaveLength(1);
  const { streams } = mocks.hubs[0];
  expect(streams.map(item => item.id)).toEqual([topic.id, '12']);
  streams[0].observer.next('ready');
  expect(first).toHaveBeenLastCalledWith('Connected', true);
  expect(other).not.toHaveBeenCalledWith('Connected', true);
  leave();
  first.mockClear();
  streams[0].observer.next('changed');
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenLastCalledWith('Connected', true);
  leaveAgain();
  expect(streams[0].dispose).toHaveBeenCalledOnce();
  expect(mocks.stop).not.toHaveBeenCalled();
  leaveOther();
  expect(mocks.stop).toHaveBeenCalledOnce();
});

it('catches up after reconnection and ignores stale delivery after sign-out', async () => {
  const live = new LiveUpdates('fixture');
  const listener = vi.fn();
  live.subscribe(topic, listener);
  await vi.advanceTimersByTimeAsync(0);
  const first = mocks.hubs[0];
  first.streams[0].observer.next('ready');
  first.closed();
  expect(listener).toHaveBeenLastCalledWith('Reconnecting', false);
  await vi.advanceTimersByTimeAsync(1000);
  const next = mocks.hubs[1].streams[0];
  expect(next.id).toBe(topic.id);
  next.observer.next('ready');
  expect(listener).toHaveBeenLastCalledWith('Connected', true);
  live.stop();
  listener.mockClear();
  next.observer.next('changed');
  mocks.hubs[1].closed();
  await vi.runAllTimersAsync();
  expect(listener).not.toHaveBeenCalled();
  expect(mocks.hubs).toHaveLength(2);
});

it('bounds startup failures and allows manual reconnect', async () => {
  mocks.open.mockRejectedValue(new Error('unavailable'));
  const live = new LiveUpdates('fixture');
  const listener = vi.fn();
  live.subscribe(topic, listener);
  await vi.runAllTimersAsync();
  expect(listener).toHaveBeenLastCalledWith('Disconnected', false);
  expect(mocks.open).toHaveBeenCalledTimes(5);
  mocks.open.mockResolvedValue(undefined);
  live.reconnect();
  await vi.advanceTimersByTimeAsync(0);
  mocks.hubs.at(-1)!.streams[0].observer.next('ready');
  expect(listener).toHaveBeenLastCalledWith('Connected', true);
  live.stop();
});
