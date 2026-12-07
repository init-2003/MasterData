import React, { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/index.js';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { display, number, price } from '../../../shared/utils/format.js';
import { productThumbUrl } from '../../../shared/utils/image-url.js';
import { fetchPublic, postCustomer } from '../services/api.js';
import { cartPieces, cartTotal } from '../store/cart-store.js';
import { LineField } from '../components/common/LineField.jsx';
import { DeliveryArt } from '../components/order/CheckoutArt.jsx';
import { Loader } from '../components/common/Loader.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { ProductImage } from '../components/product/ProductImage.jsx';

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
      { name: 'address', label: 'checkout.address', maxLength: 255, required: true, autoComplete: 'street-address', multiline: true },
      { name: 'zip', label: 'checkout.zip', maxLength: 5, autoComplete: 'postal-code', inputMode: 'numeric' },
      { name: 'remark', label: 'checkout.remark', maxLength: 150, multiline: true },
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

// The fields the account holds. The tick stands for "the form says what the account says", so typing
// something else takes it off by itself.
const deliveryKeys = ['name', 'tel', 'address', 'zip'];
const delivery = (source) => Object.fromEntries(deliveryKeys.map((key) => [key, source[key] ?? '']));
export const sameDelivery = (form, saved) => deliveryKeys.every((key) => form[key] === saved[key]);

export function SavedAddress({ saved, checked, disabled, onChange }) {
  const { t: translate } = useTranslation();
  const place = [saved.address, saved.zip].filter(Boolean).join(' ');
  return <label className="checkout-saved">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={onChange} />
    <span>
      <strong>{translate('checkout.useSaved')}</strong>
      {[saved.name, place, saved.tel].filter(Boolean).map((line, index) => <span key={index}>{line}</span>)}
    </span>
  </label>;
}

// Confirmed details are kept for this tab, so a refresh does not lose them. They are filed by customer
// and dropped once the order is placed or the customer asks to change them.
export const confirmedDetails = {
  key: (customerId) => `sptc.checkout.${customerId}`,
  read(customerId) {
    try {
      const kept = JSON.parse(sessionStorage.getItem(this.key(customerId)));
      return kept?.form ? kept : null;
    } catch {
      return null;
    }
  },
  write(customerId, value) {
    try {
      if (value) sessionStorage.setItem(this.key(customerId), JSON.stringify(value));
      else sessionStorage.removeItem(this.key(customerId));
    } catch { /* A browser that keeps nothing only loses them on refresh. */ }
  },
};

export function orderError(error) {
  if (error.code === 'cart_changed') return t('checkout.cartChanged');
  if (error.code === 'price_changed') return t('checkout.priceChanged');
  if (error.code === 'product_unavailable') return t('checkout.unavailable');
  if (error.code === 'invalid_input') return t('checkout.invalid');
  // The server answered with a refusal, so nothing was ordered.
  if (error.status) return t('checkout.refused');
  return t('checkout.silent');
}

// Covers the whole page, header included, while an order is on its way. A modal dialog also keeps
// the keyboard out of what is behind it.
function SendingScreen({ label }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);
  return <dialog ref={ref} className="sending-screen" aria-label={label} onCancel={(event) => event.preventDefault()}>
    <Loader silent />
    <p role="status">{label}</p>
  </dialog>;
}

export function CheckoutPage({ customerId, cart, store, navigate, cartRoute, onPlaced, announce }) {
  const { t: translate } = useTranslation();
  const [kept] = useState(() => confirmedDetails.read(customerId));
  const [form, setForm] = useState(() => ({ ...emptyForm, ...kept?.form }));
  const [problems, setProblems] = useState({});
  // Off until asked for: it replaces the delivery details kept on the account.
  const [keepAddress, setKeepAddress] = useState(Boolean(kept?.keepAddress));
  // The delivery details kept on the account, and those typed for somewhere else while they are in use.
  const [saved, setSaved] = useState(null);
  const other = useRef(delivery({}));
  // Confirming the delivery details locks them until the customer asks to change them.
  const [locked, setLocked] = useState(Boolean(kept));
  // The version of the account's details as this page read them; saving over a newer one is refused.
  const revision = useRef('');
  // The list of chosen products opens and closes with a slide, which a plain details element cannot do.
  const [itemsOpen, setItemsOpen] = useState(false);
  const [state, setState] = useState({ busy: false, error: '' });
  const edited = useRef(Boolean(kept));
  const inputs = useRef({});

  useEffect(() => {
    store.reload();
    const controller = new AbortController();
    fetchPublic('account', { signal: controller.signal })
      .then((profile) => {
        revision.current = profile.revision;
        if (!controller.signal.aborted && profile.address) setSaved(delivery(profile));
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

  const usingSaved = Boolean(saved) && sameDelivery(form, saved);
  const toggleSaved = () => {
    edited.current = true;
    if (!usingSaved) other.current = delivery(form);
    setForm((current) => ({ ...current, ...(usingSaved ? other.current : saved) }));
    setProblems({});
  };

  // Checks the details and nothing else: the order goes only from the button beside the summary.
  const toggleLocked = () => {
    if (locked) {
      confirmedDetails.write(customerId, null);
      setLocked(false);
      return;
    }
    const wrong = checkoutProblems(form);
    setProblems(wrong);
    const first = Object.keys(wrong)[0];
    if (first) {
      inputs.current[first]?.focus();
      return;
    }
    // Details of the account still on their way must not replace what was confirmed.
    edited.current = true;
    confirmedDetails.write(customerId, { form, keepAddress });
    setLocked(true);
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
        ...form,
        items: store.getState().items.map(({ id, qty, price: unitPrice }) => ({ id, qty, price: unitPrice })),
      });
      await store.ordered();
      confirmedDetails.write(customerId, null);
      // The order stands whether or not the address could be saved.
      if (keepAddress && !usingSaved) {
        const { name, tel, address, zip } = form;
        await postCustomer('save-address', { revision: revision.current, name, tel, address, zip })
          .catch(() => announce(translate('checkout.addressNotSaved'), 'error'));
      }
      onPlaced(placed.id);
    } catch (error) {
      await store.reload();
      setState({ busy: false, error: orderError(error) });
    }
  };

  const piecesText = translate('cartPage.pieces', { count: cartPieces(cart.items) });
  const total = price(cartTotal(cart.items));
  const filled = cart.items.length > 0;
  const heading = <h2 id="catalog-heading" tabIndex={-1}>{translate('checkout.heading')}</h2>;

  return <section className="store-section checkout-page" aria-labelledby="catalog-heading">
    {state.busy && <SendingScreen label={translate('checkout.busy')} />}
    {state.error && <p className="store-alert" role="alert">{state.error}</p>}
    {!filled && <div className="checkout-title"><DeliveryArt />{heading}</div>}
    {!filled && cart.status === 'loading' && <div className="store-loading" aria-busy="true"><Loader /></div>}
    {cart.status === 'ready' && !filled && !state.busy && <div className="store-empty">
      {translate('checkout.empty')} <RouteLink to={cartRoute} navigate={navigate} after={{ type: 'top' }}>{translate('checkout.viewCart')}</RouteLink>
    </div>}

    {filled && <form className="checkout" onSubmit={submit} noValidate>
      <div className="checkout-main">
      <div className="checkout-card">
        <div className="checkout-title">
          <DeliveryArt />
          <div>
            {heading}
            <p>{translate('checkout.intro')}</p>
          </div>
        </div>
        {saved && <SavedAddress saved={saved} checked={usingSaved} disabled={locked} onChange={toggleSaved} />}
        {sections.map((section) => <fieldset key={section.title} className="checkout-part">
          <legend>{translate(section.title)}</legend>
          {section.fields.map(({ name, ...field }) => <LineField key={name} id={`checkout-${name}`} name={name}
            {...field} label={translate(field.label)} problem={problems[name]} value={form[name]} onChange={update(name)}
            disabled={locked} inputRef={(node) => { inputs.current[name] = node; }} />)}
        </fieldset>)}
        {!usingSaved && <label className="checkout-keep">
          <input type="checkbox" checked={keepAddress} disabled={locked}
            onChange={(event) => setKeepAddress(event.currentTarget.checked)} />
          {translate('checkout.keepAddress')}
        </label>}
        <button type="button" className={`${locked ? 'secondary-button' : 'primary-button'} checkout-form-confirm`} onClick={toggleLocked} disabled={state.busy}>
          {translate(locked ? 'checkout.editAddress' : 'checkout.confirmShort')}
        </button>
      </div>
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
