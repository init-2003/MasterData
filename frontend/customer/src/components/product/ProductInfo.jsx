import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoaderCircle, ShoppingBag, Minus, Plus } from 'lucide-react';
import { display, price, shownPrice } from '../../../../shared/utils/format.js';
import { productThumbUrl } from '../../../../shared/utils/image-url.js';
import { maxQuantity } from '../../store/cart-store.js';
import { ImageViewer } from './ImageViewer.jsx';
import { ProductImage } from './ProductImage.jsx';
import { ProductTabs } from './ProductTabs.jsx';

const clamp = (value) => Math.min(maxQuantity, Math.max(1, Number.parseInt(value, 10) || 1));

// The short description, one point for each line written. A single line stays a sentence.
function Summary({ text }) {
  const { t } = useTranslation();
  const lines = text.split(/\r?\n/).map((line) => line.trim().replace(/^(?:•|[-*](?=\s))\s*/, '')).filter(Boolean);
  if (lines.length === 0) return null;
  return <section className="product-note product-short">
    <h3>{t('product.summary')}</h3>
    {lines.length === 1
      ? <p>{lines[0]}</p>
      : <ul>{lines.map((line, index) => <li key={index}>{line}</li>)}</ul>}
  </section>;
}

// How many to put in the cart, then the two buttons. The toast tells how it went.
function BuyBox({ item, orderable, onAddToCart, onBuyNow }) {
  const { t } = useTranslation();
  // The box may be empty for a moment while typing, so it keeps the text as typed.
  const [draft, setDraft] = useState('1');
  // Set once "buy now" has added the product, so a second press cannot add it again.
  const [leaving, setLeaving] = useState(false);
  // True while the product is being put in the cart; the button shows a spinner.
  const [busy, setBusy] = useState(false);
  const quantity = clamp(draft);
  const step = (change) => setDraft(String(clamp(quantity + change)));

  return <div className="product-buy">
    {orderable && <div className="product-buy-quantity">
      <span aria-hidden="true">{t('product.quantity')}</span>
      <div className="quantity">
        <button type="button" onClick={() => step(-1)} disabled={quantity <= 1} aria-label={t('product.decrease')}>
          <Minus aria-hidden="true" />
        </button>
        <input type="number" inputMode="numeric" min={1} max={maxQuantity} aria-label={t('product.quantity')} value={draft}
          onChange={(event) => {
            const { value } = event.currentTarget;
            setDraft(Number(value) > maxQuantity ? String(maxQuantity) : value);
          }}
          onBlur={() => setDraft(String(quantity))} />
        <button type="button" onClick={() => step(1)} disabled={quantity >= maxQuantity} aria-label={t('product.increase')}>
          <Plus aria-hidden="true" />
        </button>
      </div>
    </div>}
    <div className="product-buy-actions">
      <button type="button" className={busy ? 'primary-button is-loading' : 'primary-button'} disabled={!orderable || leaving || busy}
        aria-busy={busy}
        onClick={async () => {
          setDraft(String(quantity));
          setBusy(true);
          try {
            await onAddToCart(item, quantity);
          } finally {
            setBusy(false);
          }
        }}>
        {busy ? <LoaderCircle aria-hidden="true" /> : <ShoppingBag aria-hidden="true" />}{t('product.add')}
      </button>
      <button type="button" className="product-buy-now" disabled={!orderable || leaving}
        onClick={() => {
          setDraft(String(quantity));
          setLeaving(onBuyNow(item, quantity).added);
        }}>
        {t('product.buyNow')}
      </button>
    </div>
  </div>;
}

// One product in full: its pictures, what it is, and a box to order it from; then the description.
// `onAddToCart` is missing while customer accounts are off.
export function ProductInfo({ item, headingRef, onAddToCart, onBuyNow }) {
  const { t } = useTranslation();
  const [selectedImage, setSelectedImage] = useState(0);
  const [viewing, setViewing] = useState(false);
  const zoomRef = useRef(null);
  const images = item.images ?? [];
  const activeSrc = images[selectedImage] ?? images[0] ?? '';
  // A product without a price cannot be ordered, so no zero price is shown for it.
  const orderable = Number(item.price) > 0;
  const brand = item.brand && item.brand !== '-' ? item.brand : '';

  return <>
    <div className="product-view">
      <div className={images.length > 1 ? 'product-gallery has-thumbs' : 'product-gallery'}>
        <div className="product-main-image">
          {/* A new key makes the next picture fade in. With a picture, a press shows it large. */}
          {activeSrc
            ? <button key={activeSrc} ref={zoomRef} type="button" className="product-zoom" aria-haspopup="dialog"
              aria-label={t('product.enlarge', { name: display(item.name) })} onClick={() => setViewing(true)}>
              <ProductImage src={productThumbUrl(activeSrc, 960)} alt={display(item.name)} />
            </button>
            : <ProductImage src="" />}
        </div>
        {images.length > 1 && <div className="product-thumbs">
          {images.map((src, index) => (
            <button key={`${index}-${src}`} type="button" className={index === selectedImage ? 'is-active' : undefined}
              aria-pressed={index === selectedImage} onClick={() => setSelectedImage(index)}
              aria-label={t('viewer.view', { n: index + 1 })}>
              <img src={productThumbUrl(src, 160)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
            </button>
          ))}
        </div>}
      </div>
      <div className="product-order">
        <div className="product-heading">
          {brand && <p className="product-brand">{brand}</p>}
          <h2 id="product-heading" className="product-title" tabIndex={-1} ref={headingRef}>{display(item.name)}</h2>
          <p className="product-code">{t('product.code')} <span>{display(item.code)}</span></p>
        </div>
        <p className="product-price">
          <strong>{orderable ? price(item.price) : shownPrice(item.price)}</strong>{item.unit && item.unit !== '-' && <span> / {item.unit}</span>}
        </p>
        {onAddToCart && <BuyBox item={item} orderable={orderable} onAddToCart={onAddToCart} onBuyNow={onBuyNow} />}
      </div>
      {item.shortNote && <div className="product-about"><Summary text={item.shortNote} /></div>}
    </div>
    <ProductTabs note={item.note} />
    {viewing && activeSrc && <ImageViewer name={display(item.name)} images={images} selected={selectedImage}
      onSelect={setSelectedImage} onClosed={() => {
        setViewing(false);
        // Another picture chosen in the large view replaces the button that opened it.
        zoomRef.current?.focus({ preventScroll: true });
      }} />}
  </>;
}
