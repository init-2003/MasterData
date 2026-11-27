import React from 'react';

// Wraps a promotion image in its link, opened in a new tab. Without a web address the image is not clickable.
export function ImageLink({ href, className, children }) {
  if (!/^https?:\/\//i.test(href ?? '')) return children;
  return <a className={className} href={href} target="_blank" rel="noopener noreferrer" draggable={false}>
    {children}<span className="sr-only"> (เปิดในแท็บใหม่)</span>
  </a>;
}
