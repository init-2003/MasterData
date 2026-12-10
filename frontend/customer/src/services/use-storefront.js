import { useEffect, useRef, useState } from 'react';
import { resolveApiUrl } from '../../../shared/utils/api-base.js';
import { storefrontJitterMs, storefrontRefreshMs } from '../utils/storefront.js';
import { fetchPublic } from './api.js';

export const emptyStorefront = { carousel: [], promoBanner: [], promoSale: [], promoLevel: [], company: null, demo: false, loaded: false };

export function normalizeStorefront(data, mapUrl = resolveApiUrl) {
  const mapImg = (rows = []) => rows.map((row) => ({ ...row, imageUrl: mapUrl(row.imageUrl) }));
  return {
    carousel: mapImg(data?.carousel),
    promoBanner: mapImg(data?.promoBanner),
    promoSale: mapImg(data?.promoSale),
    promoLevel: mapImg(data?.promoLevel),
    company: data?.company ?? null,
    demo: Boolean(data?.demo),
  };
}

/**
 * Coordinates storefront refreshes for one browser tab:
 * - Loads once initially on any route (so footer company info and header promotions marker are populated).
 * - Polls only while `active` (the home page is open), with interval + jitter, pausing while hidden or offline.
 * - Shares fresh responses across sibling tabs via BroadcastChannel to avoid duplicate fetches.
 */
export function createStorefrontPoller({
  fetchData,
  onData,
  scope = 'public',
  intervalMs = storefrontRefreshMs,
  jitterMs = storefrontJitterMs,
  random = Math.random,
  now = Date.now,
  doc = typeof document !== 'undefined' ? document : null,
  win = typeof window !== 'undefined' ? window : null,
  nav = typeof navigator !== 'undefined' ? navigator : null,
  createChannel = typeof BroadcastChannel !== 'undefined' ? (name) => new BroadcastChannel(name) : null,
}) {
  let controller = null;
  let timer = null;
  let active = false;
  let loadedOnce = false;
  let lastSyncedAt = 0;
  let disposed = false;
  let channel = null;

  const isOffline = () => Boolean(nav && nav.onLine === false);
  const isHidden = () => Boolean(doc && doc.hidden);

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const load = () => {
    if (disposed || isOffline()) return;
    controller?.abort();
    const own = new AbortController();
    controller = own;
    Promise.resolve(fetchData(own.signal))
      .then((data) => {
        if (disposed || own.signal.aborted) return;
        const next = normalizeStorefront(data);
        lastSyncedAt = now();
        onData(next);
        try { channel?.postMessage({ type: 'storefront', at: lastSyncedAt, data: next }); } catch { /* Channel may be closed. */ }
      })
      .catch(() => { /* Storefront banners are optional. */ });
  };

  const schedule = () => {
    clearTimer();
    if (disposed || !active) return;
    const delay = intervalMs + Math.floor(random() * Math.max(0, jitterMs));
    timer = setTimeout(() => {
      timer = null;
      if (disposed || !active) return;
      const freshFromSibling = lastSyncedAt > 0 && (now() - lastSyncedAt) < Math.max(0, intervalMs - 2000);
      if (!isHidden() && !isOffline() && !freshFromSibling) {
        load();
      }
      schedule();
    }, delay);
  };

  const onVisible = () => {
    if (!disposed && active && !isHidden()) load();
  };
  const onOnline = () => {
    if (!disposed && active && !isHidden()) load();
  };

  if (createChannel) {
    try {
      channel = createChannel(`sptc.storefront.${scope}`);
      channel.onmessage = (event) => {
        if (disposed || event?.data?.type !== 'storefront' || !event.data.data) return;
        lastSyncedAt = typeof event.data.at === 'number' ? event.data.at : now();
        onData(event.data.data);
      };
    } catch {
      channel = null;
    }
  }
  doc?.addEventListener?.('visibilitychange', onVisible);
  win?.addEventListener?.('online', onOnline);

  return {
    setActive(nextActive) {
      if (disposed) return;
      const wasActive = active;
      active = Boolean(nextActive);
      if (!loadedOnce) {
        loadedOnce = true;
        load();
      } else if (active && !wasActive) {
        load();
      }
      if (active) {
        schedule();
      } else {
        clearTimer();
      }
    },
    dispose() {
      disposed = true;
      clearTimer();
      controller?.abort();
      doc?.removeEventListener?.('visibilitychange', onVisible);
      win?.removeEventListener?.('online', onOnline);
      try { channel?.close?.(); } catch { /* Already closed. */ }
      channel = null;
    },
  };
}

export function useStorefront(active, scope = 'public') {
  const [storefront, setStorefront] = useState(emptyStorefront);
  const pollerRef = useRef(null);

  useEffect(() => {
    const poller = createStorefrontPoller({
      scope,
      fetchData: (signal) => fetchPublic('storefront', { signal }),
      // Identical content keeps the same reference so slides do not restart when nothing changed.
      // `loaded` says the first answer has come, so the home page can wait for it behind one loading screen.
      onData: (data) => setStorefront((current) => {
        const next = { ...data, loaded: true };
        return JSON.stringify(current) === JSON.stringify(next) ? current : next;
      }),
    });
    pollerRef.current = poller;
    // Without an answer in a few seconds (offline, a failing server) the page goes on without the promotions.
    const giveUp = setTimeout(() => setStorefront((current) => (current.loaded ? current : { ...current, loaded: true })), 6000);
    return () => {
      clearTimeout(giveUp);
      poller.dispose();
      if (pollerRef.current === poller) pollerRef.current = null;
    };
  }, [scope]);

  useEffect(() => {
    pollerRef.current?.setActive(active);
  }, [active, scope]);

  return storefront;
}
