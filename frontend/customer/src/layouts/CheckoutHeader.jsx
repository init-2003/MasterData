import React from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, Lock } from 'lucide-react';
import logoUrl from '../../../shared/assets/sptc-wordmark.svg';
import { cartRoute, homeRoute } from '../routes/route.js';
import { RouteLink } from '../components/common/RouteLink.jsx';

export function CheckoutHeader({ navigate, demo, done = false }) {
  const { t } = useTranslation();
  return <header className="checkout-header">
    <div className="store-container checkout-header-inner">
      <p className="checkout-header-title"><Lock aria-hidden="true" />{done ? t('checkoutHeader.order') : t('checkoutHeader.ordering')}</p>
      <RouteLink to={homeRoute} navigate={navigate} after={{ type: 'top', focus: 'brand' }} className="store-brand">
        <img className="store-wordmark" src={logoUrl} alt="SPTC" width="246" height="78" />
      </RouteLink>
      <RouteLink to={done ? homeRoute : cartRoute} navigate={navigate} after={done ? { type: 'top', focus: 'brand' } : { type: 'top', focus: 'heading' }} className="checkout-header-back">
        <ChevronLeft aria-hidden="true" />{done ? t('checkoutHeader.continue') : t('checkoutHeader.backToCart')}
      </RouteLink>
    </div>
    {demo && <p className="store-demo-badge checkout-header-demo">{t('common.demo')}</p>}
  </header>;
}
