import React, { useState } from 'react';

// An image with a spinner over it until it has loaded or failed. The parent must be positioned.
// announce is for single previews; lists leave it off so a screen reader does not repeat it per row.
export function LoadingImage({ src, announce = false, onLoad, onError, ...props }) {
  // Remembering which address finished makes a new address start loading again without extra effects.
  const [settled, setSettled] = useState('');
  return <>
    <img {...props} src={src}
      onLoad={(event) => { setSettled(src); onLoad?.(event); }}
      onError={(event) => { setSettled(src); onError?.(event); }} />
    {settled !== src && <span className="image-loading" role={announce ? 'status' : undefined}>
      <span className="loading-spinner" aria-hidden="true" />
      <span className="image-loading-text">กำลังโหลดภาพ…</span>
    </span>}
  </>;
}
