import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { display, number, shownPrice } from '../../../../shared/utils/format.js';
import { resolveApiUrl } from '../../../../shared/utils/api-base.js';
import { productThumbUrl } from '../../../../shared/utils/image-url.js';
import { fetchPublic } from '../../services/api.js';
import { listRoute, productRoute } from '../../routes/route.js';
import { RouteLink } from '../common/RouteLink.jsx';
import { Loader } from '../common/Loader.jsx';
import { ProductImage } from '../product/ProductImage.jsx';

export const minSearchLength = 2;
const productCount = 4;
const typeCount = 6;
// How long typing has to rest before the shop asks the server.
const searchDelayMs = 300;
const toList = { type: 'top', focus: 'heading' };
const fold = (value) => String(value).toLocaleLowerCase('th');

// The text with every part that matches the search marked.
export function Highlight({ text, term }) {
  const whole = String(text);
  const lower = fold(whole);
  const wanted = fold(term);
  if (!wanted) return whole;
  const parts = [];
  let from = 0;
  for (let at = lower.indexOf(wanted); at >= 0; at = lower.indexOf(wanted, from)) {
    if (at > from) parts.push(whole.slice(from, at));
    parts.push(<mark key={at}>{whole.slice(at, at + wanted.length)}</mark>);
    from = at + wanted.length;
  }
  parts.push(whole.slice(from));
  return <>{parts}</>;
}

// Types named like the search come first, then the types of the products shown. A type
// is offered only once, and only when the shop has it.
export function suggestedTypes(term, types, typeCounts, items) {
  const counts = new Map(typeCounts.map((entry) => [entry.name, entry.count]));
  const named = types.filter((name) => fold(name).includes(fold(term)));
  const ofItems = items.map((item) => item.category).filter((name) => types.includes(name));
  return [...new Set([...named, ...ofItems])]
    .map((name) => ({ name, count: counts.get(name) ?? null }))
    .filter((entry) => entry.count !== 0)
    .slice(0, typeCount);
}

// What the shop finds while the customer is still typing. `onPick` closes the search.
export function SearchPanel({ term, types = [], typeCounts = [], navigate, onPick }) {
  const { t } = useTranslation();
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState({ key: '', items: [], total: 0, error: false });
  const key = JSON.stringify([term, attempt]);
  const loading = loaded.key !== key;

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchPublic('catalog', { query: { q: term, page: '1', pageSize: String(productCount), sort: 'images-first' }, signal: controller.signal })
        .then((data) => {
          if (controller.signal.aborted) return;
          const items = (data.items ?? []).map((item) => ({ ...item, images: (item.images ?? []).map(resolveApiUrl) }));
          setLoaded({ key, items, total: data.total ?? items.length, error: false });
        })
        .catch(() => { if (!controller.signal.aborted) setLoaded({ key, items: [], total: 0, error: true }); });
    }, searchDelayMs);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, key]);

  const found = !loading && !loaded.error;
  const matching = suggestedTypes(term, types, typeCounts, found ? loaded.items : []);

  return <div className="search-panel" role="region" aria-label={t('search.region')}
    onClick={(event) => { if (event.target.closest('a')) onPick(); }}>
    <div className="search-panel-head">
      <p role="status">
        {loading && <span className="search-loading"><Loader small silent />{t('search.searching')}</span>}
        {found && loaded.total > 0 && <><strong>{t('search.products')}</strong> ({number.format(loaded.total)})</>}
        {found && loaded.total === 0 && t('search.none')}
      </p>
      {found && loaded.total > 0 && <RouteLink to={listRoute({ q: term })} navigate={navigate} after={toList}>
        {t('search.all')}
      </RouteLink>}
    </div>
    {!loading && loaded.error && <div className="store-alert" role="alert">
      {t('search.failed')} <button type="button" onClick={() => setAttempt((value) => value + 1)}>{t('common.tryAgain')}</button>
    </div>}
    {found && loaded.items.length > 0 && <ul className="search-products">
      {loaded.items.map((item) => <li key={item.id}>
        <RouteLink to={productRoute(item.id, item.name)} navigate={navigate} after={{ type: 'top' }}>
          <span className="search-product-image"><ProductImage src={productThumbUrl(item.images[0], 480)} /></span>
          <span className="search-product-name"><Highlight text={display(item.name)} term={term} /></span>
          <span className="search-product-price">{shownPrice(item.price)}</span>
        </RouteLink>
      </li>)}
    </ul>}
    {matching.length > 0 && <div className="search-types">
      <h2>{t('search.categories')}</h2>
      <ul>
        {matching.map((entry) => <li key={entry.name}>
          <RouteLink to={listRoute({ type: entry.name })} navigate={navigate} after={toList}>
            <span><Highlight text={entry.name} term={term} /></span>
            {entry.count != null && <span className="search-type-count">({number.format(entry.count)})</span>}
          </RouteLink>
        </li>)}
      </ul>
    </div>}
  </div>;
}
