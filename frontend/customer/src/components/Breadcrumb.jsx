import React from 'react';
import { homeRoute, listRoute } from '../services/route.js';
import { RouteLink } from './RouteLink.jsx';

// Where the product list stands: home, then the chosen type, then the search.
// The last step is the current view, so it is plain text.
export function Breadcrumb({ type, search, navigate }) {
  const steps = [{ label: 'หน้าแรก', to: homeRoute, after: { type: 'top', focus: 'brand' } }];
  if (type) steps.push({ label: type, to: listRoute({ type }), after: { type: 'top', focus: 'heading' } });
  if (search) steps.push({ label: `ผลการค้นหา "${search}"` });
  else if (!type) steps.push({ label: 'สินค้าทั้งหมด' });

  return <nav className="breadcrumb" aria-label="เส้นทางนำทาง">
    <ol>
      {steps.map((step, index) => <li key={`${index}-${step.label}`}>
        {index > 0 && <span className="breadcrumb-separator" aria-hidden="true">/</span>}
        {index === steps.length - 1
          ? <span className="breadcrumb-current" aria-current="page">{step.label}</span>
          : <RouteLink to={step.to} after={step.after} navigate={navigate}>{step.label}</RouteLink>}
      </li>)}
    </ol>
  </nav>;
}
