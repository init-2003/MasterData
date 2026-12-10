import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiBaseUrl } from '../../../../shared/utils/api-base.js';
import { orderLinkHref } from '../../routes/route.js';
import { postCustomer } from '../../services/api.js';

export function OrderShareControls({ id }) {
  const { t } = useTranslation();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const input = useRef(null);

  const update = async (revoke) => {
    setBusy(true);
    setMessage('');
    try {
      const data = await postCustomer(revoke ? 'revoke-order-link' : 'share-order', { id });
      setUrl(revoke ? '' : orderLinkHref(data, apiBaseUrl()));
      setMessage(revoke ? 'revoked' : '');
    } catch {
      setMessage('failed');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setMessage('copied');
    } catch {
      input.current?.focus();
      input.current?.select();
      setMessage('copyManually');
    }
  };

  return <section className="order-share-controls" aria-label={t('orderShare.label')}>
    <div className="order-share-actions">
      <button type="button" className="secondary-button" disabled={busy} onClick={() => update(false)}>{t('orderShare.create')}</button>
      <button type="button" className="secondary-button" disabled={busy} onClick={() => update(true)}>{t('orderShare.revoke')}</button>
    </div>
    {url && <>
      <p>{t('orderShare.description')}</p>
      <div className="order-share-url">
        <input ref={input} value={url} readOnly aria-label={t('orderShare.label')} />
        <button type="button" className="secondary-button" disabled={busy} onClick={copy}>{t('orderShare.copy')}</button>
      </div>
    </>}
    {message && <p role={message === 'failed' ? 'alert' : 'status'}>{t(`orderShare.${message}`)}</p>}
  </section>;
}
