import { useEffect, useState } from 'react';

// True while the visitor is scrolling down the page, so the header can step out of the way.
// It comes back as soon as they scroll up, and always shows near the top.
export function useHideOnScroll(keepWithin = 160) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const update = () => {
      const y = window.scrollY;
      if (y <= keepWithin) setHidden(false);
      // Small movements, as from a trackpad settling, change nothing.
      else if (Math.abs(y - last) < 6) return;
      else setHidden(y > last);
      last = y;
    };
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [keepWithin]);

  return hidden;
}
