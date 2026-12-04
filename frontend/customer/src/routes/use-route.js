import { useCallback, useEffect, useRef, useState } from 'react';
import { parseRoute, routeHref } from './route.js';

const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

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

    const remember = () => positions.current.set(entry.current, window.scrollY);
    const restore = (event) => {
      entry.current = event.state?.key ?? newKey();
      afterRender.current = { type: 'restore', y: positions.current.get(entry.current) ?? 0 };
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
      positions.current.set(entry.current, window.scrollY);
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
