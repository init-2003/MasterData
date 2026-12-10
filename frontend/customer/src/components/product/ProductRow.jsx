import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Play } from 'lucide-react';
import { number } from '../../../../shared/utils/format.js';
import { resolveApiUrl } from '../../../../shared/utils/api-base.js';
import { productRowSize } from '../../utils/storefront.js';
import { fetchPublic } from '../../services/api.js';
import { listRoute } from '../../routes/route.js';
import { ProductCard } from './ProductCard.jsx';
import { Rail } from '../common/Rail.jsx';
import { Loader } from '../common/Loader.jsx';
import { RouteLink } from '../common/RouteLink.jsx';

export function productRowQuery(type) {
  return { type, pageSize: String(productRowSize), sort: 'images-first' };
}

// One product type as a scrolling row. It loads when it comes near the screen.
// A product page gives its own title, and leaves its product out of the row. It shows the row
// `boxed`: a framed panel, with how many products the type has in all (`count`).
export function ProductRow({ index, type, title = type, excludeId, boxed = false, count = null, navigate, onSelect, onAddToCart, onWait }) {
  const { t } = useTranslation();
  const sectionRef = useRef(null);
  const [near, setNear] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [brand, setBrand] = useState('');
  const [state, setState] = useState({ items: null, error: false });

  useEffect(() => {
    if (near) return undefined;
    if (typeof IntersectionObserver !== 'function') {
      setNear(true);
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setNear(true);
    }, { rootMargin: '400px 0px' });
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near) return undefined;
    const controller = new AbortController();
    setState({ items: null, error: false });
    // The home page waits behind its loading screen for the rows that are loading.
    onWait?.(type, true);
    fetchPublic('catalog', { query: productRowQuery(type), signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        onWait?.(type, false);
        setState({
          items: (data.items ?? []).map((item) => ({ ...item, images: (item.images ?? []).map(resolveApiUrl) })),
          error: false,
        });
      })
      .catch(() => { if (!controller.signal.aborted) { onWait?.(type, false); setState({ items: null, error: true }); } });
    return () => { controller.abort(); onWait?.(type, false); };
  }, [near, type, attempt, onWait]);

  const items = state.items?.filter((item) => item.id !== excludeId);
  if (items?.length === 0) return null;
  const brands = boxed ? [] : [...new Set((items ?? []).map((item) => item.brand?.trim()).filter(Boolean))];
  const selectedBrand = brands.length > 1 && brands.includes(brand) ? brand : '';
  const visibleItems = selectedBrand ? items.filter((item) => item.brand?.trim() === selectedBrand) : items;
  const headingId = `product-row-${index}`;

  const toType = { to: listRoute({ type }), navigate, after: { type: 'top', focus: 'heading' } };

  return <section ref={sectionRef} className={boxed ? 'store-section product-row is-boxed' : 'store-section product-row'}
    aria-labelledby={headingId}>
    {boxed
      ? <div className="product-box-head">
        <h2 id={headingId}>
          {/* The title is the way to the whole type; the count is what that list holds. */}
          <RouteLink {...toType}>
            <span>{title}{count != null && ` (${number.format(count)})`}</span>
            <Play className="product-box-more" aria-hidden="true" />
          </RouteLink>
        </h2>
        <p>{t('row.others', { type })}</p>
      </div>
      : <div className="product-row-bar">
        <h2 id={headingId}>{title}</h2>
        <RouteLink {...toType} aria-label={t('row.viewAllLabel', { type })}>
          {t('row.viewAll')}<ChevronRight aria-hidden="true" />
        </RouteLink>
      </div>}
    {brands.length > 1 && <div className="product-row-filters" role="group" aria-label={t('row.brandFilter', { type })}>
      <button type="button" onClick={() => setBrand('')} aria-pressed={!selectedBrand}>{t('row.all')}</button>
      {brands.map((name) => <button key={name} type="button" onClick={() => setBrand(name)}
        aria-pressed={selectedBrand === name}>{name}</button>)}
    </div>}
    {state.error && <div className="store-alert" role="alert">
      {t('row.failed')} <button type="button" onClick={() => setAttempt((value) => value + 1)}>{t('common.tryAgain')}</button>
    </div>}
    {!state.error && !state.items && <div className="product-row-loading" aria-busy="true">
      <Loader small />
    </div>}
    {visibleItems && <Rail key={selectedBrand} label={t('row.railLabel', { type })} className="product-rail" keepButtons={boxed} paginate={!boxed}>
      {visibleItems.map((item) => <li key={item.id}><ProductCard item={item} onSelect={onSelect} onAddToCart={onAddToCart} /></li>)}
    </Rail>}
  </section>;
}
