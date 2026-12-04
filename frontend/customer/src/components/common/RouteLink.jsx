import React from 'react';
import { routeHref } from '../../routes/route.js';

// A real link, so it can open in a new tab. A plain click changes the view without reloading.
export function RouteLink({ to, navigate, after, children, ...props }) {
  return <a {...props} href={routeHref(to)} onClick={(event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to, { after });
  }}>{children}</a>;
}
