import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveApiUrl } from '../../shared/utils/api-base.js';
import { App } from './App.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { SharedPurchaseOrderPage } from './pages/PurchaseOrderPage.jsx';
import { Loader } from './components/common/Loader.jsx';
import { forgetWelcomeBanners } from './components/home/WelcomePopup.jsx';
import { fetchPublic, fetchSession, postCustomer, setSignedOutHandler, signIn, signOut } from './services/api.js';
import { createCartStore } from './store/cart-store.js';
import { afterLoginHref, appBase, loginHref, readOrderLink } from './routes/route.js';

const currentAddress = () => `${window.location.pathname}${window.location.search}`;
const showAddress = (address) => window.history.replaceState(null, '', address);

const browserStorage = () => {
  try { return window.localStorage; } catch { return null; }
};

// The shop of one signed-in customer: the same pages, plus their cart and orders.
function CustomerShop({ customer, onSignOut }) {
  const store = useMemo(() => createCartStore({
    load: () => fetchPublic('cart'),
    save: (items, expectedRevision) => postCustomer('save-cart', expectedRevision ? { items, expectedRevision } : { items }),
    storage: browserStorage(),
    storageKey: `sptc.cart.${customer.id}`,
    mapImage: resolveApiUrl,
  }), [customer.id]);
  const cart = useSyncExternalStore(store.subscribe, store.getState, store.getState);

  useEffect(() => {
    store.reload();
    // Leaving the signed-in shop removes this customer's cart copy from the browser.
    return () => store.discard();
  }, [store]);

  const account = useMemo(() => ({
    customer,
    store,
    signOut: async () => {
      await store.close();
      await onSignOut();
    },
  }), [customer, store, onSignOut]);

  return <App account={account} cart={cart} />;
}

export function Root() {
  const [link, setLink] = useState(() => typeof window === 'undefined' ? null : readOrderLink(window.location));
  useEffect(() => {
    const update = () => setLink(readOrderLink(window.location));
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  if (link) return <SharedPurchaseOrderPage key={JSON.stringify(link)} link={link} />;
  return <ShopRoot />;
}

// Decides what a visitor gets: the shop opens only after sign-in.
function ShopRoot() {
  const { t } = useTranslation();
  const [session, setSession] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const signedOut = useCallback(() => setSession((current) => (
    current.status === 'ready' && current.customer ? { ...current, customer: null, expired: true } : current
  )), []);

  useEffect(() => {
    setSignedOutHandler(signedOut);
    return () => setSignedOutHandler(null);
  }, [signedOut]);

  useEffect(() => {
    const controller = new AbortController();
    setSession({ status: 'loading' });
    fetchSession(controller.signal)
      .then((data) => { if (!controller.signal.aborted) setSession({ status: 'ready', ...data }); })
      .catch(() => { if (!controller.signal.aborted) setSession({ status: 'error' }); });
    return () => controller.abort();
  }, [attempt]);

  // The sign-in page has its own address, which remembers the page that was asked for.
  const needsSignIn = session.status === 'ready' && !session.customer;
  useEffect(() => {
    if (needsSignIn) showAddress(loginHref(currentAddress()));
  }, [needsSignIn]);

  const login = async (username, password) => {
    const data = await signIn(username, password);
    // The welcome banners greet every sign-in.
    forgetWelcomeBanners();
    // The shop reads the address as it opens, so it is set first.
    showAddress(afterLoginHref(currentAddress()));
    setSession({ status: 'ready', ...data });
  };

  const logout = useCallback(async () => {
    try {
      const data = await signOut();
      // The next person to sign in starts at the home page.
      showAddress(`${appBase}login/`);
      setSession({ status: 'ready', ...data });
    } catch {
      // Reading the session again shows whether the sign-out reached the server.
      setAttempt((value) => value + 1);
    }
  }, []);

  if (session.status === 'loading') {
    return <div className="loading-screen" aria-busy="true"><Loader instant /></div>;
  }
  if (session.status === 'error') {
    return <div className="loading-screen">
      <div className="store-alert" role="alert">
        {t('app.unreachable')} <button type="button" onClick={() => setAttempt((value) => value + 1)}>{t('common.tryAgain')}</button>
      </div>
    </div>;
  }
  if (!session.customer) return <LoginPage demo={session.demo} expired={session.expired} onLogin={login} />;
  return <CustomerShop key={session.customer.id} customer={session.customer} onSignOut={logout} />;
}
