// Keeps the sign-in alive while the person is working in the page. The server ends a session after 30 minutes
// without a request, and typing in a form makes none. While there has been activity (a key, a click, a touch, a
// scroll) in the last `activeWithinMs`, one light request is made every `everyMs`. Someone who has left stays out
// of it, so the session still ends 30 minutes after they stop. A tab out of sight makes no request.
const events = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];

export const keepAliveEveryMs = 5 * 60 * 1000;
export const keepAliveActiveWithinMs = 25 * 60 * 1000;

export function startKeepAlive({
  ping,
  everyMs = keepAliveEveryMs,
  activeWithinMs = keepAliveActiveWithinMs,
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null,
  now = Date.now,
}) {
  if (!win) return () => {};
  let lastActivity = now();
  let stopped = false;
  let busy = false;
  const touch = () => { lastActivity = now(); };
  for (const name of events) win.addEventListener(name, touch, { passive: true, capture: true });

  const tick = async () => {
    if (stopped || busy || doc?.hidden || now() - lastActivity > activeWithinMs) return;
    busy = true;
    try {
      await ping();
    } catch {
      // A failed ping (offline, a busy server) is tried again at the next turn; the page carries on.
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(tick, everyMs);
  // Coming back to the tab after a long time shows at once whether the session is still there.
  const onVisible = () => { if (!doc?.hidden) { touch(); tick(); } };
  doc?.addEventListener('visibilitychange', onVisible);

  return () => {
    stopped = true;
    clearInterval(timer);
    for (const name of events) win.removeEventListener(name, touch, { capture: true });
    doc?.removeEventListener('visibilitychange', onVisible);
  };
}
