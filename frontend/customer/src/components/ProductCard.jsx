import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { display, price } from '../../../shared/utils/format.js';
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

// The card opens the details. The cart button sits beside it, as a button cannot hold another button.
export function ProductCard({ item, onSelect, onAddToCart }) {
  return <div className="product-card">
    <button type="button" className="product-tile" onClick={() => onSelect(item.id)}>
    <span className="product-tile-image"><ProductImage src={item.images?.[0]} /></span>
    <span className="product-tile-body">
      <span className="product-tile-name"><ProductName name={item.name} brand={item.brand} /></span>
      <span className="product-tile-foot">
        <span className="product-tile-price">
          <span className="product-tile-amount">{price(item.price)}</span>
          {item.unit && item.unit !== '-' && <span className="product-tile-unit">/ {item.unit}</span>}
        </span>
        <span className="product-tile-cart-space" aria-hidden="true" />
      </span>
    </span>
    <span className="sr-only">ดูรายละเอียดสินค้า</span>
    </button>
    <button type="button" className="product-tile-cart" aria-label={`หยิบใส่ตะกร้า ${display(item.name)}`}
      onClick={() => onAddToCart?.(item)}>
      <ShoppingBag aria-hidden="true" />
    </button>
  </div>;
}
