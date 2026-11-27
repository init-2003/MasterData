import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { resolveApiUrl } from '../../../shared/utils/api-base.js';
import { productRowSize } from '../config/storefront.js';
import { fetchPublic } from '../services/api.js';
import { listRoute } from '../services/route.js';
import { ProductCard } from './ProductCard.jsx';
import { Rail } from './Rail.jsx';
import { RouteLink } from './RouteLink.jsx';

export function productRowQuery(type) {
  return { type, pageSize: String(productRowSize), sort: 'images-first', excludeLowPrice: '1' };
}

// One product type as a scrolling row. It loads when it comes near the screen.
export function ProductRow({ index, type, navigate, onSelect, onAddToCart }) {
  const sectionRef = useRef(null);
  const [near, setNear] = useState(false);
  const [attempt, setAttempt] = useState(0);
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
    fetchPublic('catalog', { query: productRowQuery(type), signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setState({
          items: (data.items ?? []).map((item) => ({ ...item, images: (item.images ?? []).map(resolveApiUrl) })),
          error: false,
        });
      })
      .catch(() => { if (!controller.signal.aborted) setState({ items: null, error: true }); });
    return () => controller.abort();
  }, [near, type, attempt]);

  if (state.items?.length === 0) return null;
  const headingId = `product-row-${index}`;

  return <section ref={sectionRef} className="store-section product-row" aria-labelledby={headingId}>
    <div className="product-row-bar">
      <h2 id={headingId}>{type}</h2>
      <RouteLink to={listRoute({ type })} navigate={navigate} after={{ type: 'top', focus: 'heading' }}
        aria-label={`ดูทั้งหมดในประเภท${type}`}>
        ดูทั้งหมด<ChevronRight aria-hidden="true" />
      </RouteLink>
    </div>
    {state.error && <div className="store-alert" role="alert">
      โหลดสินค้าประเภทนี้ไม่สำเร็จ <button type="button" onClick={() => setAttempt((value) => value + 1)}>ลองอีกครั้ง</button>
    </div>}
    {!state.error && !state.items && <div className="product-row-loading" aria-busy="true">
      <span className="loading-spinner" aria-hidden="true" />
    </div>}
    {state.items && <Rail label={`สินค้า${type}`} className="product-rail">
      {state.items.map((item) => <li key={item.id}><ProductCard item={item} onSelect={onSelect} onAddToCart={onAddToCart} /></li>)}
    </Rail>}
  </section>;
}
