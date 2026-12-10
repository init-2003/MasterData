import { useEffect, useState } from 'react';

// Whether the header was hidden when the visitor left each history entry, so going back finds it as they left it.
const hiddenAt = new Map();
// How long after going back the page may still jump to the place it remembers (the app waits for the page to grow).
const restoreWindowMs = 3500;

// Whether the header was hidden when the visitor left the entry now showing. It is only ever kept hidden away from
// the top, and coming back brings the page to the same place.
const wasHidden = () => typeof window !== 'undefined' && Boolean(window.history)
  && (hiddenAt.get(window.history.state?.key) ?? false);

// True while the visitor is scrolling down the page, so the header can step out of the way.
// It comes back as soon as they scroll up, and always shows near the top. When they go back to a page, the
// header is as it was when they left, in place at once with no sliding, and the page returning to its place
// does not count as scrolling, until the visitor wheels, touches or presses a key. `instant` stays true until the visitor next moves the header themselves.
export function useHideOnScroll(keepWithin = 160) {
  const [state, setState] = useState(() => {
    // A header made anew on the way back starts as it was left.
    const kept = wasHidden();
    return { hidden: kept, instant: kept };
  });

  useEffect(() => {
    let last = window.scrollY;
    let restoringUntil = 0;
    let current = wasHidden();
    const set = (value) => {
      current = value;
      hiddenAt.set(window.history.state?.key, value);
      // While the page is returning to its place, the header goes where it belongs without sliding there.
      setState({ hidden: value, instant: Date.now() < restoringUntil });
    };
    const update = () => {
      const y = window.scrollY;
      // Near the top it always shows, however the visitor got there.
      if (y <= keepWithin) {
        if (current) set(false);
        last = y;
        return;
      }
      // The page returning to its place is not the visitor: the header stays as it was left until they act.
      if (Date.now() < restoringUntil) {
        last = y;
        return;
      }
      // Small movements, as from a trackpad settling, change nothing.
      if (Math.abs(y - last) < 6) return;
      else if ((y > last) !== current) set(y > last);
      last = y;
    };
    const back = (event) => {
      restoringUntil = Date.now() + restoreWindowMs;
      current = hiddenAt.get(event.state?.key) ?? false;
      setState({ hidden: current, instant: true });
    };
    // The visitor taking over ends the wait.
    const acted = () => { restoringUntil = 0; };
    const acts = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('popstate', back);
    for (const name of acts) window.addEventListener(name, acted, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('popstate', back);
      for (const name of acts) window.removeEventListener(name, acted);
    };
  }, [keepWithin]);

  return state;
}
