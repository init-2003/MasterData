import React, { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/index.js';
import { useTranslation } from 'react-i18next';
import { ChevronDown, HandCoins, Landmark, Truck } from 'lucide-react';
import { display, number, price } from '../../../shared/utils/format.js';
import { productThumbUrl } from '../../../shared/utils/image-url.js';
import { fetchPublic, postCustomer } from '../services/api.js';
import { cartPieces, cartTotal } from '../store/cart-store.js';
import { LineField } from '../components/common/LineField.jsx';
import { Loader } from '../components/common/Loader.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { ProductImage } from '../components/product/ProductImage.jsx';

export const paymentMethods = [
  { value: 'T', label: 'checkout.payT', icon: Landmark },
  { value: 'M', label: 'checkout.payM', icon: HandCoins },
];

// Field sizes follow what the API accepts.
const sections = [
  {
    title: 'checkout.recipient',
    fields: [
      { name: 'name', label: 'checkout.name', maxLength: 255, required: true, autoComplete: 'name' },
      { name: 'tel', label: 'checkout.tel', maxLength: 255, required: true, autoComplete: 'tel', type: 'tel' },
      { name: 'email', label: 'checkout.email', maxLength: 100, autoComplete: 'email', type: 'email' },
    ],
  },
  {
    title: 'checkout.shipping',
    fields: [
      { name: 'address', label: 'checkout.address', maxLength: 255, required: true, autoComplete: 'street-address', multiline: true, rows: 2 },
      { name: 'zip', label: 'checkout.zip', maxLength: 5, autoComplete: 'postal-code', inputMode: 'numeric' },
      { name: 'remark', label: 'checkout.remark', maxLength: 150, multiline: true, rows: 2 },
    ],
  },
];

const fields = sections.flatMap((section) => section.fields);
const emptyForm = Object.fromEntries(fields.map((field) => [field.name, '']));

const missing = {
  name: 'checkout.missingName',
  tel: 'checkout.missingTel',
  address: 'checkout.missingAddress',
};

// What is wrong with the form, by field, in the order the fields are shown.
export function checkoutProblems(form) {
  const problems = {};
  for (const field of fields) {
    const value = String(form[field.name] ?? '').trim();
    if (field.required && !value) problems[field.name] = t(missing[field.name]);
    else if (field.type === 'email' && value && !/^[^\s@]+@[^\s@]+$/.test(value)) problems[field.name] = t('checkout.badEmail');
  }
  return problems;
}

export function orderError(error) {
  if (error.code === 'cart_changed') return t('checkout.cartChanged');
  if (error.code === 'price_changed') return t('checkout.priceChanged');
  if (error.code === 'product_unavailable') return t('checkout.unavailable');
  if (error.code === 'invalid_input') return t('checkout.invalid');
  // The server answered with a refusal, so nothing was ordered.
  if (error.status) return t('checkout.refused');
  return t('checkout.silent');
}

export function CheckoutPage({ cart, store, navigate, cartRoute, onPlaced }) {
  const { t: translate } = useTranslation();
  const [form, setForm] = useState(emptyForm);
  const [problems, setProblems] = useState({});
  const [payment, setPayment] = useState('T');
  // The list of chosen products opens and closes with a slide, which a plain details element cannot do.
  const [itemsOpen, setItemsOpen] = useState(false);
  const [state, setState] = useState({ busy: false, error: '' });
  const edited = useRef(false);
  const inputs = useRef({});

  useEffect(() => {
    store.reload();
    const controller = new AbortController();
    fetchPublic('account', { signal: controller.signal })
      .then((profile) => {
        // Details typed before the saved ones arrive are kept.
        if (controller.signal.aborted || edited.current) return;
        const { name, tel, address, zip, email } = profile;
        setForm((current) => ({ ...current, name, tel, address, zip, email }));
        setProblems({});
      })
      .catch(() => { /* The customer can still type them. */ });
    return () => controller.abort();
  }, [store]);

  const update = (name) => (event) => {
    edited.current = true;
    const { value } = event.currentTarget;
    setForm((current) => ({ ...current, [name]: value }));
    setProblems((current) => ({ ...current, [name]: undefined }));
  };

  const ready = cart.status === 'ready' && cart.items.length > 0 && cart.items.every((item) => item.orderable);
  const blocked = cart.items.some((item) => !item.orderable);

  const submit = async (event) => {
    event.preventDefault();
    if (state.busy || !ready) return;
    const wrong = checkoutProblems(form);
    setProblems(wrong);
    const first = Object.keys(wrong)[0];
    if (first) {
      inputs.current[first]?.focus();
      return;
    }
    setState({ busy: true, error: '' });
    if (!await store.flush()) {
      setState({ busy: false, error: translate('checkout.saveFailed') });
      return;
    }
    try {
      const placed = await postCustomer('place-order', {
        paymentMethod: payment,
        ...form,
        items: store.getState().items.map(({ id, qty, price: unitPrice }) => ({ id, qty, price: unitPrice })),
      });
      await store.ordered();
      onPlaced(placed.id);
    } catch (error) {
      await store.reload();
      setState({ busy: false, error: orderError(error) });
    }
  };

  const piecesText = translate('cartPage.pieces', { count: cartPieces(cart.items) });
  const total = price(cartTotal(cart.items));
  const filled = cart.items.length > 0;
  const heading = <h2 id="catalog-heading" tabIndex={-1}><Truck aria-hidden="true" />{translate('checkout.heading')}</h2>;

  return <section className="store-section checkout-page" aria-labelledby="catalog-heading">
    {state.error && <p className="store-alert" role="alert">{state.error}</p>}
    {!filled && <div className="checkout-title">{heading}</div>}
    {!filled && cart.status === 'loading' && <div className="store-loading" aria-busy="true"><Loader /></div>}
    {cart.status === 'ready' && !filled && !state.busy && <div className="store-empty">
      {translate('checkout.empty')} <RouteLink to={cartRoute} navigate={navigate} after={{ type: 'top' }}>{translate('checkout.viewCart')}</RouteLink>
    </div>}

    {filled && <form className="checkout" onSubmit={submit} noValidate>
      <div className="checkout-main">
      <div className="checkout-card">
        <div className="checkout-title">
          {heading}
          <p>{translate('checkout.intro')}</p>
        </div>
        {sections.map((section) => <fieldset key={section.title} className="checkout-part">
          <legend>{translate(section.title)}</legend>
          {section.fields.map(({ name, ...field }) => <LineField key={name} id={`checkout-${name}`} name={name}
            {...field} label={translate(field.label)} problem={problems[name]} value={form[name]} onChange={update(name)}
            inputRef={(node) => { inputs.current[name] = node; }} />)}
        </fieldset>)}
      </div>

      {/* Only the ways the shop can take: there is no online payment. */}
      <fieldset className="checkout-payment">
        <legend>{translate('checkout.payment')}</legend>
        {paymentMethods.map(({ value, label, icon: Icon }) => <label key={value}>
          <input type="radio" name="paymentMethod" value={value} checked={payment === value}
            onChange={() => setPayment(value)} />
          <Icon aria-hidden="true" />
          <span>{translate(label)}</span>
        </label>)}
      </fieldset>
      </div>

      <div className="checkout-side">
        <div className="checkout-summary">
          <div className="checkout-items">
            <button type="button" className="checkout-items-toggle" aria-expanded={itemsOpen} aria-controls="checkout-items-list"
              onClick={() => setItemsOpen((open) => !open)}>
              {translate('checkout.selected', { pieces: piecesText })}<ChevronDown aria-hidden="true" />
            </button>
            <div id="checkout-items-list" className={itemsOpen ? 'checkout-items-body is-open' : 'checkout-items-body'} inert={!itemsOpen}>
            <ul>
              {cart.items.map((item) => <li key={item.id}>
                <span className="checkout-item-image"><ProductImage src={productThumbUrl(item.image, 160)} /></span>
                <span className="checkout-item-name">{display(item.name)} × {number.format(item.qty)}</span>
                <strong>{item.orderable ? price(cartTotal([item])) : '—'}</strong>
              </li>)}
            </ul>
            </div>
          </div>
          <div className="checkout-totals">
            <h3>{translate('checkout.summary')}</h3>
            <dl>
              <div><dt>{translate('checkout.total')}</dt><dd>{total}</dd></div>
              <div className="checkout-grand"><dt>{translate('checkout.grand', { pieces: piecesText })}</dt><dd>{total}</dd></div>
            </dl>
          </div>
        </div>
        {blocked && <p className="store-alert" role="alert">
          {translate('checkout.blocked')}<RouteLink to={cartRoute} navigate={navigate} after={{ type: 'top' }}>{translate('checkout.backToCart')}</RouteLink>
        </p>}
        <button type="submit" className="checkout-confirm" disabled={!ready || state.busy}>
          {state.busy ? translate('checkout.busy') : translate('checkout.confirm')}
        </button>
      </div>
    </form>}
  </section>;
}
