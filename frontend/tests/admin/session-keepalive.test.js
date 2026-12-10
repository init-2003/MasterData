import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { startKeepAlive } from '../../admin/src/services/session-keepalive.js';

const make = () => {
  const handlers = new Map();
  const win = {
    addEventListener: (name, fn) => handlers.set(name, fn),
    removeEventListener: (name) => handlers.delete(name),
  };
  const doc = { hidden: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  return { win, doc, handlers };
};

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it('pings every few minutes while the person is active, and stops when stopped', async () => {
  const { win, doc } = make();
  const ping = vi.fn().mockResolvedValue({});
  const stop = startKeepAlive({ ping, everyMs: 1000, activeWithinMs: 10_000, win, doc, now: Date.now });
  await vi.advanceTimersByTimeAsync(3000);
  expect(ping).toHaveBeenCalledTimes(3);
  stop();
  await vi.advanceTimersByTimeAsync(3000);
  expect(ping).toHaveBeenCalledTimes(3);
});

it('leaves the session to end once there has been no activity for a while', async () => {
  const { win, doc, handlers } = make();
  const ping = vi.fn().mockResolvedValue({});
  startKeepAlive({ ping, everyMs: 1000, activeWithinMs: 5000, win, doc, now: Date.now });
  await vi.advanceTimersByTimeAsync(5000);
  const before = ping.mock.calls.length;
  await vi.advanceTimersByTimeAsync(10_000);
  expect(ping.mock.calls.length).toBe(before);
  handlers.get('keydown')();
  await vi.advanceTimersByTimeAsync(1000);
  expect(ping.mock.calls.length).toBe(before + 1);
});

it('makes no request from a tab out of sight, and survives a failed request', async () => {
  const { win, doc } = make();
  const ping = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({});
  startKeepAlive({ ping, everyMs: 1000, activeWithinMs: 60_000, win, doc, now: Date.now });
  await vi.advanceTimersByTimeAsync(1000);
  expect(ping).toHaveBeenCalledTimes(1);
  doc.hidden = true;
  await vi.advanceTimersByTimeAsync(3000);
  expect(ping).toHaveBeenCalledTimes(1);
  doc.hidden = false;
  await vi.advanceTimersByTimeAsync(1000);
  expect(ping).toHaveBeenCalledTimes(2);
});
