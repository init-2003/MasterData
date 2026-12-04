import React from 'react';
import { useTranslation } from 'react-i18next';
import { Loader } from './Loader.jsx';

// The spinner while a page loads, then the failure message with a retry button.
export function Loading({ view, failure }) {
  const { t } = useTranslation();
  if (view.loading) {
    return <div className="store-loading" aria-busy="true"><Loader /></div>;
  }
  if (!view.error) return null;
  return <div className="store-alert" role="alert">
    {failure} <button type="button" onClick={view.retry}>{t('common.tryAgain')}</button>
  </div>;
}
