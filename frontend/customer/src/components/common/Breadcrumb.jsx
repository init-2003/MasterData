import React from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { homeRoute, listRoute } from '../../routes/route.js';
import { RouteLink } from './RouteLink.jsx';

// Where the customer stands: home, then the chosen type, then the search or the product. The last
// step after home is the current view, so it is plain text. The list of all products has no step
// of its own, so there home stays a link.
export function Breadcrumb({ type, search, product, navigate }) {
  const { t } = useTranslation();
  const toList = { type: 'top', focus: 'heading' };
  const steps = [{ label: t('common.home'), to: homeRoute, after: { type: 'top', focus: 'brand' } }];
  if (type) steps.push({ label: type, to: listRoute({ type }), after: toList });
  if (search) steps.push({ label: t('breadcrumb.results', { term: search }) });
  if (product) steps.push({ label: product });

  return <nav className="breadcrumb" aria-label={t('breadcrumb.label')}>
    <ol>
      {steps.map((step, index) => <li key={`${index}-${step.label}`}>
        {index > 0 && <ChevronRight className="breadcrumb-separator" aria-hidden="true" />}
        {index > 0 && index === steps.length - 1
          ? <span className="breadcrumb-current" aria-current="page">{step.label}</span>
          : <RouteLink to={step.to} after={step.after} navigate={navigate}>{step.label}</RouteLink>}
      </li>)}
    </ol>
  </nav>;
}
