import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveApiUrl } from '../../../shared/utils/api-base.js';
import { fetchPublic } from '../services/api.js';
import { homeRoute } from '../routes/route.js';
import { Breadcrumb } from '../components/common/Breadcrumb.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { Loader } from '../components/common/Loader.jsx';
import { ProductInfo } from '../components/product/ProductInfo.jsx';
import { ProductRow } from '../components/product/ProductRow.jsx';

// Give each product its own `key`, so nothing carries over from the one shown before.
export function ProductPage({ id, navigate, onName, onSelect, onAddToCart, onBuyNow, onAddFromCard, typeCounts = [] }) {
  const { t } = useTranslation();
  const [state, setState] = useState({ status: 'loading', item: null });
  const [attempt, setAttempt] = useState(0);
  const headingRef = useRef(null);
  const { status, item } = state;

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading', item: null });
    fetchPublic('catalog-item', { query: { id }, signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setState({ status: 'ready', item: { ...data, images: (data.images ?? []).map(resolveApiUrl) } });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setState({ status: error.status === 404 || error.status === 422 ? 'missing' : 'error', item: null });
      });
    return () => controller.abort();
  }, [id, attempt]);

  // The browser tab and the focus follow the product once it is on screen.
  useEffect(() => {
    if (!item) return;
    onName(id, item.name ?? '');
    headingRef.current?.focus({ preventScroll: true });
  }, [id, item, onName]);

  const type = item?.category && item.category !== '-' ? item.category : '';

  return <div className="product-page">
    {item && <Breadcrumb type={type} product={item.name ?? item.code} navigate={navigate} />}
    {status === 'loading' && <div className="store-loading" aria-busy="true">
      <Loader />
    </div>}
    {status === 'error' && <div className="store-alert" role="alert">
      {t('productPage.failed')} <button type="button" onClick={() => setAttempt((value) => value + 1)}>{t('common.tryAgain')}</button>
    </div>}
    {status === 'missing' && <div className="store-alert" role="alert">
      {t('productPage.notFound')} <RouteLink to={homeRoute} navigate={navigate} after={{ type: 'top', focus: 'brand' }}>{t('list.backHome')}</RouteLink>
    </div>}
    {item && <ProductInfo item={item} headingRef={headingRef} onAddToCart={onAddToCart} onBuyNow={onBuyNow} />}
    {type && <ProductRow index="related" type={type} title={t('productPage.related')} excludeId={item.id} boxed
      count={typeCounts.find((entry) => entry.name === type)?.count ?? null}
      navigate={navigate} onSelect={onSelect} onAddToCart={onAddFromCard} />}
  </div>;
}
