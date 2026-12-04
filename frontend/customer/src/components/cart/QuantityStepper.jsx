import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { maxQuantity } from '../../store/cart-store.js';

// Minus, the number and plus in one frame. The cart changes as it is pressed or typed into.
export function QuantityStepper({ item, name, store }) {
  // While typing, the box may be empty for a moment. The cart changes only when it holds a number.
  const { t } = useTranslation();
  const [draft, setDraft] = useState(null);
  const step = (qty) => {
    setDraft(null);
    store.setQuantity(item.id, qty);
  };
  const type = (event) => {
    const { value } = event.currentTarget;
    setDraft(value);
    const qty = Number.parseInt(value, 10);
    if (qty >= 1) store.setQuantity(item.id, qty);
  };

  return <div className="quantity">
    <button type="button" onClick={() => step(item.qty - 1)} disabled={item.qty <= 1}
      aria-label={t('stepper.decrease', { name })}><Minus aria-hidden="true" /></button>
    <input type="number" inputMode="numeric" min={1} max={maxQuantity} aria-label={t('stepper.quantity', { name })}
      // A number past the limit shows the limit at once.
      value={draft === null || Number(draft) > maxQuantity ? item.qty : draft}
      onChange={type} onBlur={() => setDraft(null)} />
    <button type="button" onClick={() => step(item.qty + 1)} disabled={item.qty >= maxQuantity}
      aria-label={t('stepper.increase', { name })}><Plus aria-hidden="true" /></button>
  </div>;
}
