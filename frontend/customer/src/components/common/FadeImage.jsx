import React, { useCallback, useState } from 'react';

// An image that fades in when it has loaded, so it does not pop onto a blank space. One already in the cache shows
// at once, with no fade. The fade and its waiting colour are in common.css (`.fade-img`).
export function FadeImage({ className = '', onLoad, onError, ...props }) {
  const [loaded, setLoaded] = useState(false);
  // A cached picture can finish loading before React listens for it.
  const ref = useCallback((image) => { if (image?.complete && image.naturalWidth) setLoaded(true); }, []);

  return <img {...props} ref={ref} className={`${className} fade-img`.trim()} data-loaded={loaded || undefined}
    onLoad={(event) => { setLoaded(true); onLoad?.(event); }}
    // A broken picture is not hidden: the page that placed it decides what to show instead.
    onError={(event) => { setLoaded(true); onError?.(event); }} />;
}
