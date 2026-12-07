import React from 'react';
import { useTranslation } from 'react-i18next';
import { Loader } from '../components/common/Loader.jsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { number } from '../../../shared/utils/format.js';
import { homeRoute } from '../routes/route.js';
import { Breadcrumb } from '../components/common/Breadcrumb.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { ProductCard } from '../components/product/ProductCard.jsx';

const toHome = { type: 'top', focus: 'brand' };
const toList = { type: 'top', focus: 'heading' };

// All products, one type, or a search result, a page at a time. The app loads the products.
export function ProductListPage({
  route, navigate, catalog, loading, error, unknownType,
  onRetry, onSelect, onAddToCart,
}) {
  const turnTo = (page) => navigate({ ...route, page }, { after: toList });
  const { t } = useTranslation();

  return <>
    <Breadcrumb type={route.type} search={route.q} navigate={navigate} />

    <div className="catalog-main">
      {unknownType && <div className="store-empty">
        {t('list.unknownType')} <RouteLink to={homeRoute} navigate={navigate} after={toHome}>{t('list.backHome')}</RouteLink>
      </div>}

      {!unknownType && <section id="catalog" className="store-section store-catalog" aria-labelledby="catalog-heading">
        {/* Hidden from sight; it names the list and takes focus after a view change. */}
        <h2 id="catalog-heading" className="sr-only" tabIndex={-1}>{t('list.heading')}</h2>
        {/* Not shown, but a screen reader still hears how many were found. */}
        {!loading && !error && <p className="sr-only" role="status">{t('list.total', { count: catalog.total })}</p>}

        {loading && <div className="store-loading" aria-busy="true"><Loader /></div>}
        {error && <div className="store-alert" role="alert">
          {error} <button type="button" onClick={onRetry}>{t('common.tryAgain')}</button>
        </div>}
        {!loading && !error && catalog.items.length === 0 && <div className="store-empty">{t('list.empty')}</div>}

        {!loading && !error && catalog.items.length > 0 && <>
          <ul className="catalog-grid">
            {catalog.items.map((item) => (
              <li key={item.id}><ProductCard item={item} onSelect={onSelect} onAddToCart={onAddToCart} /></li>
            ))}
          </ul>

          <footer className="store-pagination">
            <span>{t('list.range', {
              count: catalog.total,
              first: number.format((catalog.page - 1) * catalog.pageSize + 1),
              last: number.format(Math.min(catalog.page * catalog.pageSize, catalog.total)),
              total: number.format(catalog.total),
            })}</span>
            <div className="pagination-controls">
              <button type="button" disabled={catalog.page <= 1} onClick={() => turnTo(Math.max(1, catalog.page - 1))}
                aria-label={t('list.previousPage')}>
                <ChevronLeft aria-hidden="true" />
              </button>
              <span>{t('list.page', { page: number.format(catalog.page), total: number.format(catalog.totalPages) })}</span>
              <button type="button" disabled={catalog.page >= catalog.totalPages}
                onClick={() => turnTo(Math.min(catalog.totalPages, catalog.page + 1))} aria-label={t('list.nextPage')}>
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          </footer>
        </>}
      </section>}
    </div>
  </>;
}
