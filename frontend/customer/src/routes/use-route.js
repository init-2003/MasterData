import { useCallback, useEffect, useRef, useState } from 'react';
import { parseRoute, routeHref } from './route.js';

const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// Where the visitor was: the scroll position, and the section on screen with how far down it stood. Coming back,
// the section is put in the same place again, however much the page above it has grown or shrunk since.
export const sectionKey = (section) => section.getAttribute('aria-labelledby') || section.getAttribute('aria-label') || '';
export const snapshot = () => {
  const main = typeof document === 'undefined' ? null : document.querySelector('.store-main');
  const section = main && [...main.querySelectorAll('section.store-section')].find((item) => item.getBoundingClientRect().bottom > 1);
  const key = section ? sectionKey(section) : '';
  return { y: window.scrollY, key, top: key ? section.getBoundingClientRect().top : 0 };
};

let stopKeeping = () => {};
// For a couple of seconds after coming back, brings the remembered section back to where it stood whenever the
// page around it moves (rows loading, pictures taking their size), until the visitor takes over.
export function keepSection({ key, top }) {
  stopKeeping();
  if (!key || typeof window === 'undefined') return;
  const until = Date.now() + 2500;
  let frame = 0;
  const acts = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
  const stop = () => {
    cancelAnimationFrame(frame);
    for (const name of acts) window.removeEventListener(name, stop);
    stopKeeping = () => {};
  };
  const tick = () => {
    const section = [...document.querySelectorAll('.store-main section.store-section')].find((item) => sectionKey(item) === key);
    const delta = section ? section.getBoundingClientRect().top - top : 0;
    if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
    if (Date.now() < until) frame = requestAnimationFrame(tick);
    else stop();
  };
  for (const name of acts) window.addEventListener(name, stop, { passive: true });
  stopKeeping = stop;
  tick();
}

const currentAddress = (location) => `${location?.pathname ?? ''}${location?.search ?? ''}`;

// Keeps the route in step with browser history. `afterRender` holds what to do with
// scrolling and focus once the new view is on screen; the app carries it out.
export function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(typeof window === 'undefined' ? '' : currentAddress(window.location)));
  const routeRef = useRef(route);
  routeRef.current = route;
  const entry = useRef('');
  // Scroll position of each history entry, so back and forward return to the same place.
  const positions = useRef(new Map());
  const afterRender = useRef(null);

  useEffect(() => {
    const { history, location } = window;
    history.scrollRestoration = 'manual';
    entry.current = history.state?.key ?? newKey();
    if (location.hash === '#promotions' && routeRef.current.view === 'home') afterRender.current = { type: 'promotions' };
    // An old or unfinished address is rewritten to the page's own path.
    history.replaceState({ ...history.state, key: entry.current }, '', routeHref(routeRef.current));

    const remember = () => positions.current.set(entry.current, snapshot());
    const restore = (event) => {
      entry.current = event.state?.key ?? newKey();
      const spot = positions.current.get(entry.current) ?? { y: 0, key: '', top: 0 };
      afterRender.current = { type: 'restore', ...spot };
      setRoute(parseRoute(currentAddress(location)));
    };
    window.addEventListener('scroll', remember, { passive: true });
    window.addEventListener('popstate', restore);
    return () => {
      window.removeEventListener('scroll', remember);
      window.removeEventListener('popstate', restore);
    };
  }, []);

  const navigate = useCallback((next, { replace = false, after = null, state = {} } = {}) => {
    const { history } = window;
    const href = routeHref(next);
    // Choosing the current view again must not add a history step.
    if (replace || href === routeHref(routeRef.current)) {
      history.replaceState({ ...history.state, ...state }, '', href);
    } else {
      positions.current.set(entry.current, snapshot());
      entry.current = newKey();
      history.pushState({ ...state, key: entry.current }, '', href);
    }
    // A silent replace, such as correcting the page number, keeps any pending task.
    if (after || !replace) afterRender.current = after;
    routeRef.current = next;
    setRoute({ ...next });
  }, []);

  return { route, navigate, afterRender };
}
