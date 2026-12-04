import React, { useState } from 'react';
import { productRoute, routeHref } from '../../routes/route.js';
import { useTranslation } from 'react-i18next';
import { LoaderCircle, ShoppingBag } from 'lucide-react';
import { display, shownPrice } from '../../../../shared/utils/format.js';
import { productThumbUrl } from '../../../../shared/utils/image-url.js';
import { ProductImage } from './ProductImage.jsx';

// The brand leads the name in bold. Names that already start with it are not repeated,
// and names that mention it further on are left as they are.
function ProductName({ name, brand }) {
  const text = display(name);
  const lead = (brand ?? '').trim();
  if (!lead) return text;
  const lower = text.toLocaleLowerCase('th');
  const wanted = lead.toLocaleLowerCase('th');
  if (lower.startsWith(wanted)) return <><b>{text.slice(0, lead.length)}</b>{text.slice(lead.length)}</>;
  if (lower.includes(wanted)) return text;
  return <><b>{lead}</b> {text}</>;
}

// The card is a real link to the product, so it shows its address when pointed at and opens in a new tab. A plain click
// opens the details without reloading. The cart button sits beside it, as a link cannot hold a button.
export function ProductCard({ item, onSelect, onAddToCart }) {
  const { t } = useTranslation();
  // The button turns into a spinner while the product is being put in the cart.
  const [busy, setBusy] = useState(false);
  const add = async () => {
    setBusy(true);
    try {
      await onAddToCart?.(item);
    } finally {
      setBusy(false);
    }
  };
  const href = routeHref(productRoute(item.id, item.name));
  const open = (event) => {
    // A press for a new tab or window is left to the browser.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onSelect(item.id, item.name);
  };
  return <div className="product-card">
    <a className="product-tile" href={href} onClick={open} draggable={false}>
    <span className="product-tile-image"><ProductImage src={productThumbUrl(item.images?.[0], 480)} /></span>
    <span className="product-tile-body">
      <span className="product-tile-name"><ProductName name={item.name} brand={item.brand} /></span>
      <span className="product-tile-foot">
        <span className="product-tile-price">
          <span className="product-tile-amount">{shownPrice(item.price)}</span>
          {item.unit && item.unit !== '-' && <span className="product-tile-unit">/ {item.unit}</span>}
        </span>
        <span className="product-tile-cart-space" aria-hidden="true" />
      </span>
    </span>
    <span className="sr-only">{t('card.view')}</span>
    </a>
    <button type="button" className={busy ? 'product-tile-cart is-loading' : 'product-tile-cart'} aria-label={t('card.addTo', { name: display(item.name) })}
      aria-busy={busy} disabled={busy} onClick={add}>
      {busy ? <LoaderCircle aria-hidden="true" /> : <ShoppingBag aria-hidden="true" />}
      <span>{t('card.add')}</span>
    </button>
  </div>;
}
