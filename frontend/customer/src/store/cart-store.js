import { t } from '../i18n/index.js';
// The signed-in customer's cart. The server copy is the real one. Changes show at once and the
// whole cart is saved a moment later, one request at a time. A copy in the browser fills the
// header while the server copy loads.
export const maxQuantity = 999;
export const maxLines = 100;

// The words are read when asked for, so they follow the language of the page.
export const cartMessages = {
  get product_unavailable() { return t('cartStore.productUnavailable'); },
  get cart_changed() { return t('cartStore.changed'); },
  get cart_busy() { return t('cartStore.busy'); },
  get save() { return t('cartStore.save'); },
};

const hasPrice = (value) => Number(value) > 0;

// How many pieces are in the cart, counting every one of each line.
export function cartPieces(items) {
  return items.reduce((sum, item) => sum + item.qty, 0);
}

export function cartTotal(items) {
  // Whole satang, so the sum has no floating point error.
  const satang = items.reduce((sum, item) => sum + (item.orderable ? Math.round(Number(item.price) * 100) * item.qty : 0), 0);
  return satang / 100;
}

export function createCartStore({
  load,
  save,
  storage,
  storageKey,
  delay = 250,
  mapImage = (url) => url,
  syncTarget = typeof window !== 'undefined' && typeof window.addEventListener === 'function' ? window : null,
  visibilityTarget = typeof document !== 'undefined' && typeof document.addEventListener === 'function' ? document : null,
}) {
  const revisionKey = `${storageKey}.rev`;
  const remembered = () => {
    try {
      const items = JSON.parse(storage?.getItem(storageKey) ?? '[]');
      return Array.isArray(items) ? items : [];
    } catch {
      return [];
    }
  };
  const rememberedRevision = () => {
    try {
      const value = storage?.getItem(revisionKey);
      return typeof value === 'string' && value ? value : null;
    } catch {
      return null;
    }
  };
  let state = { items: remembered(), status: 'loading', saving: false, error: '' };
  let revision = rememberedRevision();
  const listeners = new Set();
  let timer = null;
  let dirty = false;
  let running = null;
  let disposed = false;

  const set = (changes, { persist = true } = {}) => {
    if (disposed) return;
    state = { ...state, ...changes };
    if (persist && changes.items) {
      try {
        if (revision) storage?.setItem(revisionKey, revision);
        else storage?.removeItem(revisionKey);
        storage?.setItem(storageKey, JSON.stringify(state.items));
      } catch { /* The server still has the cart. */ }
    }
    listeners.forEach((listener) => listener());
  };
  const fromServer = (data) => (data.items ?? []).map((item) => ({ ...item, image: item.image ? mapImage(item.image) : '' }));

  const reload = async () => {
    try {
      const data = await load();
      // Changes made while loading are newer than what the server sent.
      if (!dirty && !running) {
        if (typeof data?.revision === 'string') revision = data.revision;
        set({ items: fromServer(data), status: 'ready' });
      }
      return true;
    } catch {
      set({ status: state.status === 'ready' ? 'ready' : 'error' });
      return false;
    }
  };

  const onStorage = (event) => {
    if (disposed || event.key !== storageKey || dirty || running) return;
    if (event.newValue === null) {
      if (state.status === 'ready') reload();
      return;
    }
    try {
      const items = JSON.parse(event.newValue);
      if (!Array.isArray(items)) return;
      revision = rememberedRevision();
      set({ items, status: 'ready', error: '' }, { persist: false });
    } catch { /* Ignore unreadable browser storage. */ }
  };
  const onVisibility = () => {
    if (!disposed && !visibilityTarget?.hidden && !dirty && !running && state.status === 'ready') reload();
  };
  syncTarget?.addEventListener('storage', onStorage);
  visibilityTarget?.addEventListener('visibilitychange', onVisibility);

  const run = async () => {
    let ok = true;
    while (dirty && !disposed) {
      dirty = false;
      try {
        const data = await save(state.items.map(({ id, qty }) => ({ id, qty })), revision);
        if (typeof data?.revision === 'string') revision = data.revision;
        if (!dirty) set({ items: fromServer(data) });
      } catch (error) {
        ok = false;
        dirty = false;
        set({ error: cartMessages[error.code] ?? cartMessages.save });
        running = null;
        await reload();
      }
    }
    running = null;
    set({ saving: false });
    return ok;
  };

  // Saves right away and tells whether the server now has this cart.
  const flush = () => {
    clearTimeout(timer);
    timer = null;
    if (running) return running;
    if (!dirty) return Promise.resolve(true);
    running = run();
    return running;
  };

  const change = (items) => {
    dirty = true;
    set({ items, saving: true, error: '' });
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  };

  // Tells whether the product went in, and gives the message to show the customer.
  const tryAdd = (product, quantity = 1) => {
    const refused = (message) => ({ added: false, message });
    if (state.status !== 'ready') return refused(t('cartStore.loading'));
    if (!hasPrice(product.price)) return refused(t('cartStore.noPrice'));
    const line = state.items.find((item) => item.id === product.id);
    const held = line?.qty ?? 0;
    if (held + quantity > maxQuantity) {
      return refused(t('cartStore.limitLine', { max: maxQuantity }) + (held && held < maxQuantity ? t('cartStore.limitHeld', { held }) : ''));
    }
    if (line) {
      change(state.items.map((item) => (item === line ? { ...item, qty: held + quantity } : item)));
    } else {
      if (state.items.length >= maxLines) return refused(t('cartStore.limitLines', { max: maxLines }));
      change([...state.items, {
        id: product.id, name: product.name, brand: product.brand, category: product.category,
        unit: product.unit, price: product.price, qty: quantity,
        image: product.images?.[0] ?? '', orderable: true,
      }]);
    }
    return { added: true, message: t('cartStore.added', { name: product.name ?? t('cartStore.fallbackName') }) };
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    reload,
    flush,

    tryAdd,
    // Gives back the message to show the customer.
    add: (product, quantity) => tryAdd(product, quantity).message,

    setQuantity(id, qty) {
      if (state.status !== 'ready' || !Number.isInteger(qty)) return;
      const next = Math.min(maxQuantity, Math.max(1, qty));
      if (state.items.some((item) => item.id === id && item.qty !== next)) {
        change(state.items.map((item) => (item.id === id ? { ...item, qty: next } : item)));
      }
    },

    remove(id) {
      if (state.status === 'ready') change(state.items.filter((item) => item.id !== id));
    },

    // After an order, the server has removed the ordered lines.
    async ordered() {
      clearTimeout(timer);
      dirty = false;
      revision = null;
      set({ items: [] });
      await reload();
    },

    // Signing out sends what is still waiting, then stops.
    async close() {
      await flush();
      this.discard();
    },

    // Stops without saving, as when the session has run out, and forgets the browser copy.
    discard() {
      clearTimeout(timer);
      disposed = true;
      syncTarget?.removeEventListener('storage', onStorage);
      visibilityTarget?.removeEventListener('visibilitychange', onVisibility);
      listeners.clear();
      try {
        storage?.removeItem(storageKey);
        storage?.removeItem(revisionKey);
      } catch { /* Nothing to remove. */ }
    },
  };
}
