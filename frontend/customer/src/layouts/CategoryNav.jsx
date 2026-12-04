import React, { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import boltUrl from '../../../shared/assets/promo-bolt.png';
import { number } from '../../../shared/utils/format.js';
import { Rail } from '../components/common/Rail.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { homeRoute, listRoute } from '../routes/route.js';
import { useDismiss } from '../services/use-dismiss.js';
import { useHoverOpen } from '../services/use-hover-open.js';
import { categoryEntries } from '../utils/categories.js';

const toList = { type: 'top', focus: 'heading' };
const toHome = { type: 'top', focus: 'brand' };
const toPromotions = { type: 'promotions' };

export function CategoryNav({ route, navigate, types = [], typeCounts = [], hasPromotions = false }) {
  return <CategoryLinks key={route.view + ':' + (route.type ?? '') + ':' + (route.q ?? '')}
    route={route} navigate={navigate} types={types} typeCounts={typeCounts} hasPromotions={hasPromotions} />;
}

function CategoryLinks({ route, navigate, types, typeCounts, hasPromotions }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selectedRef = useRef(null);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = useId();
  useDismiss(open, setOpen, rootRef, buttonRef);

  // With a mouse the menu opens when it is pointed at (see useHoverOpen).
  const { pointAt, pointAway, press } = useHoverOpen(open, setOpen, () => setQuery(''));

  const activeType = route.view === 'list' ? route.type : '';
  const entries = categoryEntries(types, typeCounts, activeType);
  useEffect(() => {
    const selected = selectedRef.current;
    const viewport = selected?.closest('.rail-viewport');
    if (!viewport?.clientWidth) return;
    const item = selected.getBoundingClientRect();
    const frame = viewport.getBoundingClientRect();
    if (item.left < frame.left || item.right > frame.right) {
      viewport.scrollBy({ left: item.left - frame.left, behavior: 'instant' });
    }
  }, [activeType, types, typeCounts]);

  if (!entries.length && !hasPromotions) return null;
  const term = query.trim().toLocaleLowerCase('th');
  const matches = entries.filter((entry) => entry.name.toLocaleLowerCase('th').includes(term));

  const typeLink = (entry, inPanel) => <li key={entry.name} ref={!inPanel && entry.name === activeType ? selectedRef : null}>
    <RouteLink className="category-nav-link" to={listRoute({ type: entry.name })}
      navigate={(...args) => { setOpen(false); navigate(...args); }} after={toList}
      aria-current={entry.name === activeType ? 'page' : undefined} title={entry.name}>
      <span>{entry.name}</span>{inPanel && entry.count != null && <span>({number.format(entry.count)})</span>}
      {inPanel && <ChevronRight aria-hidden="true" />}
    </RouteLink>
  </li>;

  return <nav className="category-nav store-container" aria-label={t('nav.categories')}>
    <Rail label={t('nav.categories')} className="category-nav-rail">
      <li>
        <RouteLink className={hasPromotions ? 'category-nav-link category-nav-promo' : 'category-nav-link'}
          to={homeRoute} navigate={navigate} after={hasPromotions ? toPromotions : toHome}
          aria-current={route.view === 'home' ? 'page' : undefined}>
          {hasPromotions && <img className="bolt-icon" src={boltUrl} alt="" />}<span>{hasPromotions ? t('common.promotions') : t('common.home')}</span>
        </RouteLink>
      </li>
      {entries.map((entry) => typeLink(entry, false))}
    </Rail>
      {entries.length > 0 && <div ref={rootRef} className="category-nav-more" onPointerEnter={pointAt} onPointerLeave={pointAway}>
        <button ref={buttonRef} type="button" aria-expanded={open} aria-controls={panelId} onClick={press}>
          All Categories <ChevronDown aria-hidden="true" />
        </button>
        <div id={panelId} className="category-nav-panel" hidden={!open} inert={!open}>
          <div className="category-panel-tools">
            <label htmlFor={`${panelId}-search`}>{t('nav.searchCategories')}</label>
            <div className="category-panel-search">
              <Search aria-hidden="true" />
              <input id={`${panelId}-search`} type="search" value={query} maxLength={100}
                onChange={(event) => setQuery(event.currentTarget.value)} />
            </div>
          </div>
          {matches.length > 0
            ? <ul className="category-panel-grid">{matches.map((entry) => typeLink(entry, true))}</ul>
            : <p className="category-panel-empty" role="status">{t('nav.noCategory')}</p>}
        </div>
      </div>}
  </nav>;
}
