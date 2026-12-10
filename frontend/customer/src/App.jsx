import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StoreFooter } from './layouts/StoreFooter.jsx';
import { useTranslation } from 'react-i18next';
import { resolveApiUrl } from '../../shared/utils/api-base.js';
import { productRowTypes } from './utils/storefront.js';
import { cartPieces } from './store/cart-store.js';
import { prefersReducedMotion } from './utils/motion.js';
import { accountViews, cartRoute, listRoute, orderRoute, pageTitle, productRoute, routeHref } from './routes/route.js';
import { keepSection, useRoute } from './routes/use-route.js';
import { AppRoutes } from './routes/AppRoutes.jsx';
import { fetchPublic } from './services/api.js';
import { useNotice } from './services/use-notice.js';
import { useStorefront } from './services/use-storefront.js';
import { BackToTop } from './components/common/BackToTop.jsx';
import { Toast } from './components/common/Toast.jsx';
import { AddedToCartDialog } from './components/cart/AddedToCartDialog.jsx';
import { WelcomePopup } from './components/home/WelcomePopup.jsx';
import { StoreHeader } from './layouts/StoreHeader.jsx';
import { CheckoutHeader } from './layouts/CheckoutHeader.jsx';
import { PurchaseOrderPage } from './pages/PurchaseOrderPage.jsx';

const toList = { type: 'top', focus: 'heading' };
const emptyCatalog = { items: [], page: 1, pageSize: 24, total: 0, totalPages: 1 };
const catalogKey = ({ q, type }, page, attempt) => JSON.stringify([q, type, page, attempt]);

// How long the spinner of an add button turns at least, so that a quick save still shows it.
const addTurnMs = 700;

// The shop of the signed-in customer in `account`, with their `cart`.
export function App({ account, cart }) {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState({ types: [], typeCounts: [], totalProducts: null, units: [], loaded: false });
  const { route, navigate, afterRender } = useRoute();
  const accountView = accountViews.includes(route.view) ? route.view : '';
  const listing = route.view === 'list';
  const productView = route.view === 'product';
  const purchaseOrder = route.view === 'purchaseOrder';
  const home = !listing && !productView && !accountView && !purchaseOrder;
  const storefront = useStorefront(home, account.customer.id);
  const { notice, announce } = useNotice();
  // The product just put in the cart, shown in a dialog with the whole cart.
  const [added, setAdded] = useState(null);
  // Every way into the cart says how it went in the toast. Buying at once goes to the cart page.
  const putInCart = (item, quantity = 1) => {
    const result = account.store.tryAdd(item, quantity);
    announce(result.message, result.added ? 'success' : 'error');
    return result;
  };
  // The buttons that add a product wait while the cart is saved, and for at least one turn of their
  // spinner, then open the dialog with the whole cart. A product that cannot go in is told in the toast.
  const addAndShow = async (item, quantity = 1) => {
    const result = account.store.tryAdd(item, quantity);
    if (!result.added) {
      announce(result.message, 'error');
      return result;
    }
    const turn = prefersReducedMotion() ? Promise.resolve() : new Promise((done) => { setTimeout(done, addTurnMs); });
    const [ok] = await Promise.all([account.store.flush(), turn]);
    if (!ok) {
      const error = account.store.getState().error || t('cartStore.save');
      announce(error, 'error');
      return { added: false, message: error };
    }
    setAdded({ item, quantity });
    return result;
  };
  // Set when an order was just sent, so its page can say so once.
  const [placedOrder, setPlacedOrder] = useState('');
  const routeRef = useRef(route);
  routeRef.current = route;
  const [searchInput, setSearchInput] = useState(route.q);
  const [loaded, setLoaded] = useState({ key: '', data: emptyCatalog, error: false });
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const requestKey = catalogKey(route, route.page, catalogAttempt);
  const loadingCatalog = loaded.key !== requestKey;
  const catalog = loaded.data;
  const catalogError = !loadingCatalog && loaded.error ? t('app.catalogFailed') : '';
  // Image addresses that failed to load; their slides and campaign tiles are left out.
  const [brokenImages, setBrokenImages] = useState(() => new Set());
  const markBroken = (url) => setBrokenImages((current) => (current.has(url) ? current : new Set(current).add(url)));

  useEffect(() => {
    const controller = new AbortController();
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

  useEffect(() => { setSearchInput(route.q); }, [route]);

  // The product page tells which name it is showing, for the browser tab.
  const [shownProduct, setShownProduct] = useState({ id: '', name: '' });
  const nameProduct = useCallback((id, name) => setShownProduct({ id, name }), []);

  useEffect(() => {
    const name = route.view === 'product' && shownProduct.id === route.product ? shownProduct.name : '';
    document.title = pageTitle(route, name);
  }, [route, shownProduct, i18n.language]);

  const openProduct = (id, name) => navigate(productRoute(id, name), { after: { type: 'top' } });

  // Once the product page knows the name, the address says it. An older link, or one with a name that has
  // since changed, is put right without a step in the history.
  useEffect(() => {
    if (route.view !== 'product' || shownProduct.id !== route.product || !shownProduct.name) return;
    const wanted = productRoute(route.product, shownProduct.name);
    if (routeHref(wanted) !== routeHref(route)) navigate(wanted, { replace: true });
  }, [route, shownProduct, navigate]);

  // Changes one part of the list and goes back to its first page.
  const showList = (changes, after = toList) => {
    const { q, type } = routeRef.current;
    navigate(listRoute({ q, type, ...changes }), { after });
  };

  const submitSearch = (event) => {
    event.preventDefault();
    // The search box looks through every type, like the results it shows while typing.
    showList({ q: searchInput.trim(), type: '' });
  };

  const clearSearch = () => {
    setSearchInput('');
    if (route.q) showList({ q: '' }, { type: 'top' });
  };

  const loadable = (rows) => rows.filter((row) => row.imageUrl && !brokenImages.has(row.imageUrl));
  const slides = loadable(storefront.carousel);
  const welcomeBanners = loadable(storefront.promoBanner);
  const onSale = loadable(storefront.promoSale);
  const levelPromos = loadable(storefront.promoLevel);
  const hasPromotions = slides.length > 0 || onSale.length > 0 || levelPromos.length > 0;
  const placed = (id) => {
    setPlacedOrder(id);
    navigate(orderRoute(id), { replace: true, after: { type: 'top', focus: 'heading' } });
  };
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
      keepSection(task);
    };
    attempt();
    return () => cancelAnimationFrame(frame);
  }, [route, listing, loadingCatalog, hasPromotions, filters.loaded, afterRender]);

  const homeProps = { ready: storefront.loaded, slides, onSale, levelPromos, rowTypes, onImageError: markBroken, onSelect: openProduct, onAddToCart: addAndShow };
  const listProps = {
    catalog, loading: loadingCatalog, error: catalogError, unknownType,
    onRetry: () => setCatalogAttempt((value) => value + 1), onSelect: openProduct, onAddToCart: addAndShow,
  };

  // Puts the product in the cart and opens the cart, where everything to be ordered can be checked.
  // The cart is saved first, so the cart page does not read an older copy from the server.
  const buyNow = (item, quantity) => {
    const result = putInCart(item, quantity);
    if (result.added) {
      const from = routeRef.current;
      account.store.flush().then(() => {
        // The customer may have moved on while it was saving.
        if (routeRef.current === from) navigate(cartRoute, { after: toList });
      });
    }
    return result;
  };

  // The buttons on the page add the chosen quantity; the cards below add one, like everywhere else.
  const productProps = {
    onName: nameProduct, onSelect: openProduct, onAddFromCard: addAndShow, typeCounts: filters.typeCounts,
    onAddToCart: addAndShow,
    onBuyNow: buyNow,
  };

  if (purchaseOrder) return <PurchaseOrderPage key={route.order} id={route.order} navigate={navigate} />;

  return <div id="top" className="store-layout">
    {accountView === 'checkout' || accountView === 'order' ? <CheckoutHeader navigate={navigate} demo={storefront.demo} done={accountView === 'order'} />
      : <StoreHeader route={route} navigate={navigate} account={account} cart={cart} cartCount={cartPieces(cart.items)}
      demo={storefront.demo} hasPromotions={hasPromotions} types={filters.types}
      typeCounts={filters.typeCounts} search={searchInput}
      onSearchChange={setSearchInput} onSearch={submitSearch} onClearSearch={clearSearch} />}

    <main className="store-main store-container">
      <h1 className="sr-only">{productView ? t('app.headingProduct') : home && hasPromotions ? t('app.headingHome') : t('app.headingCatalog')}</h1>
      <AppRoutes route={route} navigate={navigate} account={account} cart={cart} accountView={accountView}
        placedOrder={placedOrder} onPlaced={placed} announce={announce}home={homeProps} list={listProps} product={productProps} />
    </main>

    {/* The order form keeps to itself: no links out under it. */}
    {accountView !== 'checkout' && <StoreFooter company={storefront.company} navigate={navigate} />}

    <Toast {...notice} />
    {added && <AddedToCartDialog added={added} cart={cart} store={account.store}
      onClosed={(toCart) => {
        setAdded(null);
        if (toCart) account.store.flush().then(() => navigate(cartRoute, { after: toList }));
      }} />}
    {/* Not at checkout, where it would cover the button that sends the order. */}
    {accountView !== 'checkout' && <BackToTop />}
    {/* Only on the home page, so a shared product or list link is not covered. */}
    {home && <WelcomePopup banners={welcomeBanners} onImageError={markBroken} />}
  </div>;
}
