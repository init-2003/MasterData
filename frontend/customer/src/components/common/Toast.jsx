import React from 'react';
import { Check, TriangleAlert } from 'lucide-react';

// The shop's short message, at the top right wherever the page has scrolled to. The region stays
// on the page so screen readers hear each new message.
export function Toast({ id, text, tone, leaving = false }) {
  const Icon = tone === 'error' ? TriangleAlert : Check;
  return <div className="store-toast-region" role="status">
    {/* A new key makes each new message slide in. */}
    {text && <p key={id} className="store-toast" data-tone={tone} data-leaving={leaving || undefined}><Icon aria-hidden="true" />{text}</p>}
  </div>;
}
