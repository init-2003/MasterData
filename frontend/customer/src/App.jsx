import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Megaphone, Search, X, Zap } from 'lucide-react';
import logoUrl from '../../shared/assets/sidebar-logo.jpg';
import { number, rowRange } from '../../shared/utils/format.js';
import { resolveApiUrl } from '../../shared/utils/api-base.js';
import { fetchPublic } from './services/api.js';
import { homeRoute, listRoute, pageTitle } from './services/route.js';
import { useRoute } from './services/use-route.js';
import { useNotice } from './services/use-notice.js';
import { CarouselSection } from './components/CarouselSection.jsx';
import { HeaderActions } from './components/HeaderActions.jsx';
import { ProductDetailModal } from './components/ProductDetailModal.jsx';
import { BackToTop } from './components/BackToTop.jsx';
import { Breadcrumb } from './components/Breadcrumb.jsx';
import { CampaignRail } from './components/CampaignRail.jsx';
import { ProductCard } from './components/ProductCard.jsx';
import { ProductRow } from './components/ProductRow.jsx';
import { RouteLink } from './components/RouteLink.jsx';
import { WelcomePopup } from './components/WelcomePopup.jsx';
import { announcement, cartNotice, productRowTypes } from './config/storefront.js';

const toHome = { type: 'top', focus: 'brand' };
const toList = { type: 'top', focus: 'heading' };
const emptyCatalog = { items: [], page: 1, pageSize: 24, total: 0, totalPages: 1 };
const catalogKey = ({ q, type }, page, attempt) => JSON.stringify([q, type, page, attempt]);

function CategoryNav({ hasPromotions, types, route, navigate }) {
  const viewportRef = useRef(null);
  const listRef = useRef(null);
  const [edges, setEdges] = useState({ previous: false, next: false });

  useEffect(() => {
    const viewport = viewportRef.current;
    const list = listRef.current;
    const update = () => {
      const previous = viewport.scrollLeft > 1;
      const next = viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1;
      setEdges((current) => current.previous === previous && current.next === next ? current : { previous, next });
    };
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    observer.observe(list);
    viewport.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  const scroll = (direction) => {
    const viewport = viewportRef.current;
    viewport.scrollBy({ left: direction * viewport.clientWidth * .75 });
  };

  return <nav className="store-category-bar" aria-label="โปรโมชันและประเภทสินค้า">
    <div className="store-container store-category-inner">
      <button type="button" className="category-scroll category-scroll-prev" aria-controls="store-category-list"
        aria-label="เลื่อนประเภทสินค้าย้อนกลับ" disabled={!edges.previous} onClick={() => scroll(-1)}>
        <ChevronLeft aria-hidden="true" />
      </button>
      <div id="store-category-list" className="category-viewport" ref={viewportRef}>
        <ul className="category-list" ref={listRef}>
          {hasPromotions && <li><RouteLink className="store-promo-link" to={homeRoute} navigate={navigate}
            after={{ type: 'promotions' }}>
            <Zap aria-hidden="true" />โปรโมชัน
          </RouteLink></li>}
          {types.length > 0 && ['', ...types].map((name) => <li key={name}>
            <RouteLink className="category-link" to={listRoute({ type: name })} navigate={navigate} after={toList}
              aria-current={route.view === 'list' && route.type === name ? 'page' : undefined}>
              {name || 'ทุกประเภท'}
            </RouteLink>
          </li>)}
        </ul>
      </div>
      <button type="button" className="category-scroll category-scroll-next" aria-controls="store-category-list"
        aria-label="เลื่อนดูประเภทสินค้าถัดไป" disabled={!edges.next} onClick={() => scroll(1)}>
        <ChevronRight aria-hidden="true" />
      </button>
    </div>
  </nav>;
}

export function App() {
  const [storefront, setStorefront] = useState({ carousel: [], promoBanner: [], promoSale: [], demo: false });
  const [filters, setFilters] = useState({ types: [], units: [], loaded: false });
  const { route, navigate, afterRender } = useRoute();
  const { notice, announce } = useNotice();
  const addToCart = () => announce(cartNotice);
  const listing = route.view === 'list';
  const routeRef = useRef(route);
  routeRef.current = route;
  const [searchInput, setSearchInput] = useState(route.q);
  const [loaded, setLoaded] = useState({ key: '', data: emptyCatalog, error: false });
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const requestKey = catalogKey(route, route.page, catalogAttempt);
  const loadingCatalog = loaded.key !== requestKey;
  const catalog = loaded.data;
  const catalogError = !loadingCatalog && loaded.error ? 'โหลดรายการสินค้าไม่สำเร็จ กรุณาลองอีกครั้ง' : '';
  const [detailState, setDetailState] = useState({ item: null, loading: false, error: false, notFound: false });
  const [detailReload, setDetailReload] = useState(0);
  // Image addresses that failed to load; their slides and campaign tiles are left out.
  const [brokenImages, setBrokenImages] = useState(() => new Set());
  const markBroken = (url) => setBrokenImages((current) => (current.has(url) ? current : new Set(current).add(url)));

  useEffect(() => {
    const controller = new AbortController();
    fetchPublic('storefront', { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        const mapImg = (rows = []) => rows.map((row) => ({ ...row, imageUrl: resolveApiUrl(row.imageUrl) }));
        setStorefront({
          carousel: mapImg(data.carousel),
          promoBanner: mapImg(data.promoBanner),
          promoSale: mapImg(data.promoSale),
          demo: Boolean(data.demo),
        });
      })
      .catch(() => { /* Storefront banners are optional. */ });
    fetchPublic('catalog-filters', { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setFilters({ ...data, loaded: true }); })
      .catch(() => { /* Filter options are optional. */ });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!listing) return undefined;
    const controller = new AbortController();
    const { q, type, page } = routeRef.current;
    fetchPublic('catalog', { query: { q, type, page: String(page), pageSize: '24' }, signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        const items = (data.items ?? []).map((item) => ({ ...item, images: (item.images ?? []).map(resolveApiUrl) }));
        const shownPage = data.page ?? page;
        setLoaded({ key: catalogKey({ q, type }, shownPage, catalogAttempt), data: { ...data, items }, error: false });
        // A page past the end shows the last page, and the address follows.
        if (shownPage !== page) navigate({ ...routeRef.current, page: shownPage }, { replace: true });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ key: requestKey, data: emptyCatalog, error: true });
      });
    return () => controller.abort();
  }, [listing, requestKey, catalogAttempt, navigate]);

  useEffect(() => {
    if (!route.product) {
      setDetailState({ item: null, loading: false, error: false, notFound: false });
      return undefined;
    }
    const controller = new AbortController();
    setDetailState({ item: null, loading: true, error: false, notFound: false });
    fetchPublic('catalog-item', { query: { id: route.product }, signal: controller.signal })
      .then((item) => {
        if (controller.signal.aborted) return;
        setDetailState({ item: { ...item, images: (item.images ?? []).map(resolveApiUrl) }, loading: false, error: false, notFound: false });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const notFound = error.status === 404 || error.status === 422;
        setDetailState({ item: null, loading: false, error: !notFound, notFound });
      });
    return () => controller.abort();
  }, [route.product, detailReload]);

  useEffect(() => { setSearchInput(route.q); }, [route]);

  useEffect(() => {
    const name = detailState.item && detailState.item.id === route.product ? detailState.item.name : '';
    document.title = pageTitle(route, name);
  }, [route, detailState.item]);

  // The product drawer: remember what opened it, and give focus back when it closes.
  const opener = useRef(null);
  const closing = useRef(false);
  const openProduct = (id) => {
    opener.current = document.activeElement;
    navigate({ ...routeRef.current, product: id }, { state: { openedProduct: true } });
  };
  const closeProduct = useCallback(() => {
    if (closing.current || !routeRef.current.product) return;
    // Opened from this page: go back. Opened from a shared link: stay and drop the product.
    if (window.history.state?.openedProduct) {
      closing.current = true;
      window.history.back();
    } else {
      navigate({ ...routeRef.current, product: '' }, { replace: true });
    }
  }, [navigate]);
  useEffect(() => {
    if (route.product) return;
    closing.current = false;
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
    opener.current = null;
  }, [route.product]);

  // Changes one part of the list and goes back to its first page.
  const showList = (changes, after = toList) => {
    const { q, type } = routeRef.current;
    navigate(listRoute({ q, type, ...changes }), { after });
  };

  const submitSearch = (event) => {
    event.preventDefault();
    showList({ q: searchInput.trim() });
  };

  const clearSearch = () => {
    setSearchInput('');
    if (route.q) showList({ q: '' }, { type: 'top' });
  };

  const loadable = (rows) => rows.filter((row) => row.imageUrl && !brokenImages.has(row.imageUrl));
  const slides = loadable(storefront.carousel);
  const welcomeBanners = loadable(storefront.promoBanner);
  const onSale = loadable(storefront.promoSale);
  const hasPromotions = slides.length > 0 || onSale.length > 0;
  const rowTypes = productRowTypes.filter((type) => filters.types.includes(type));
  const unknownType = listing && filters.loaded && Boolean(route.type) && !filters.types.includes(route.type)
    && !loadingCatalog && !loaded.error && catalog.total === 0;

  // Scrolling and focus wait until the content they point at is on screen.
  useEffect(() => {
    const task = afterRender.current;
    if (!task) return undefined;
    if (task.type === 'promotions') {
      const target = document.getElementById('promotions');
      if (!target) return undefined;
      afterRender.current = null;
      target.scrollIntoView();
      return undefined;
    }
    if (task.type === 'top') {
      afterRender.current = null;
      window.scrollTo({ top: 0, behavior: 'instant' });
      const focus = { heading: '#catalog-heading', brand: '.store-brand' }[task.focus];
      if (focus) document.querySelector(focus)?.focus({ preventScroll: true });
      return undefined;
    }
    if (listing && loadingCatalog) return undefined;
    // Back and forward: wait until the page is tall enough again, but not for more than a few seconds.
    const deadline = Date.now() + 3000;
    let frame = 0;
    const attempt = () => {
      const reachable = document.documentElement.scrollHeight - window.innerHeight;
      if (reachable < task.y && Date.now() < deadline) {
        frame = requestAnimationFrame(attempt);
        return;
      }
      afterRender.current = null;
      window.scrollTo({ top: task.y, behavior: 'instant' });
    };
    attempt();
    return () => cancelAnimationFrame(frame);
  }, [route, listing, loadingCatalog, hasPromotions, filters.loaded, afterRender]);

  return <div id="top" className="store-layout">
    <p className="store-announcement"><Megaphone aria-hidden="true" />{announcement}</p>
    <header className="store-topbar">
      <div className="store-utility">
        <div className="store-container store-utility-inner">
          {storefront.demo && <span className="store-demo-badge">โหมดข้อมูลตัวอย่าง</span>}
          <RouteLink to={homeRoute} navigate={navigate} after={toHome}>หน้าแรก</RouteLink>
        </div>
      </div>
      <div className="store-container store-topbar-inner">
        <RouteLink to={homeRoute} navigate={navigate} after={toHome} className="store-brand">
          <img className="store-logo" src={logoUrl} alt="" />
          <span>SPTC<span className="brand-dot">.</span></span>
        </RouteLink>
        <form className="store-search" role="search" onSubmit={submitSearch}>
          <div className="search-box">
            <input type="search" value={searchInput} onChange={(e) => setSearchInput(e.currentTarget.value)}
              placeholder="ค้นหาชื่อหรือรหัสสินค้า" aria-label="ค้นหาชื่อหรือรหัสสินค้า" maxLength={100} />
            {searchInput && <button type="button" className="search-clear" onClick={clearSearch} aria-label="ล้างคำค้นหา">
              <X aria-hidden="true" />
            </button>}
          </div>
          <button type="submit" className="store-search-submit" aria-label="ค้นหา"><Search aria-hidden="true" /></button>
        </form>
        <HeaderActions notice={notice} announce={announce} />
      </div>
      {(hasPromotions || filters.types.length > 0) && <CategoryNav hasPromotions={hasPromotions}
        types={filters.types} route={route} navigate={navigate} />}
    </header>

    <main className="store-main store-container">
      <h1 className="sr-only">{!listing && hasPromotions ? 'โปรโมชันและสินค้า' : 'แคตตาล็อกสินค้า'}</h1>
      {listing && <Breadcrumb type={route.type} search={route.q} navigate={navigate} />}

      {!listing && hasPromotions && <div id="promotions" className="store-promotions">
        <CarouselSection slides={slides} onImageError={markBroken} />
        <CampaignRail id="sale" title="โปรโมชันลดราคา" items={onSale} onImageError={markBroken} />
      </div>}

      {!listing && rowTypes.map((type, index) => <ProductRow key={type} index={index} type={type}
        navigate={navigate} onSelect={openProduct} onAddToCart={addToCart} />)}

      {!listing && <p className="store-all">
        <RouteLink to={listRoute()} navigate={navigate} after={toList}>
          ดูสินค้าทั้งหมด<ChevronRight aria-hidden="true" />
        </RouteLink>
      </p>}

      {unknownType && <div className="store-empty">
        ไม่พบประเภทสินค้านี้ <RouteLink to={homeRoute} navigate={navigate} after={toHome}>กลับหน้าแรก</RouteLink>
      </div>}

      {listing && !unknownType && <section id="catalog" className="store-section store-catalog" aria-labelledby="catalog-heading">
        <div className="catalog-head">
          {/* Hidden from sight; it names the list and takes focus after a view change. */}
          <h2 id="catalog-heading" className="sr-only" tabIndex={-1}>รายการสินค้า</h2>
          {!loadingCatalog && !catalogError && <p className="catalog-total" role="status">{number.format(catalog.total)} รายการ</p>}
        </div>


        {loadingCatalog && <div className="store-loading" aria-busy="true"><span className="loading-spinner" aria-hidden="true" /></div>}
        {catalogError && <div className="store-alert" role="alert">
          {catalogError} <button type="button" onClick={() => setCatalogAttempt((value) => value + 1)}>ลองอีกครั้ง</button>
        </div>}
        {!loadingCatalog && !catalogError && catalog.items.length === 0 && <div className="store-empty">ไม่พบสินค้าที่ตรงกับเงื่อนไข</div>}

        {!loadingCatalog && !catalogError && catalog.items.length > 0 && <>
          <ul className="catalog-grid">
            {catalog.items.map((item) => (
              <li key={item.id}><ProductCard item={item} onSelect={openProduct} onAddToCart={addToCart} /></li>
            ))}
          </ul>

          <footer className="store-pagination">
            <span>{rowRange(catalog.page, catalog.pageSize, catalog.total)}</span>
            <div className="pagination-controls">
              <button type="button" disabled={catalog.page <= 1}
                onClick={() => navigate({ ...route, page: Math.max(1, catalog.page - 1) }, { after: toList })}
                aria-label="หน้าก่อนหน้า">
                <ChevronLeft aria-hidden="true" />
              </button>
              <span>หน้า {number.format(catalog.page)} / {number.format(catalog.totalPages)}</span>
              <button type="button" disabled={catalog.page >= catalog.totalPages}
                onClick={() => navigate({ ...route, page: Math.min(catalog.totalPages, catalog.page + 1) }, { after: toList })}
                aria-label="หน้าถัดไป">
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          </footer>
        </>}
      </section>}
    </main>

    <BackToTop />
    {/* Only on the home page, so a shared product or list link is not covered. */}
    {!listing && !route.product && <WelcomePopup banners={welcomeBanners} onImageError={markBroken} />}
    <ProductDetailModal
      item={detailState.item}
      loading={detailState.loading}
      error={detailState.error}
      notFound={detailState.notFound}
      homeLink={<RouteLink to={homeRoute} navigate={navigate} after={toHome}>กลับหน้าแรก</RouteLink>}
      onClose={closeProduct}
      onRetry={() => setDetailReload((n) => n + 1)}
    />
  </div>;
}
