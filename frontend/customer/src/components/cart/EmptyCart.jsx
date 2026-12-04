import React from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { homeRoute } from '../../routes/route.js';
import { RouteLink } from '../common/RouteLink.jsx';

// A gray cart with a cross on its basket. Decoration only.
export function CartArt({ className = 'empty-cart-art' }) {
  return <svg className={className} viewBox="0 0 120 100" aria-hidden="true" focusable="false">
    <path d="M6 10h16l7 8" fill="none" stroke="#c4c4c4" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M24 20h88l-9 37c-.8 3.300-3.600 5-6.600 5H42c-3 0-5.600-2-6.400-5Z" fill="#c4c4c4" />
    <path d="M44 82h50" stroke="#c4c4c4" strokeWidth="5" strokeLinecap="round" />
    <path d="M41 62l-6 20" stroke="#c4c4c4" strokeWidth="5" strokeLinecap="round" />
    <circle cx="48" cy="92" r="6" fill="#c4c4c4" />
    <circle cx="90" cy="92" r="6" fill="#c4c4c4" />
    <path d="M62 30l16 16m0-16L62 46" stroke="#fff" strokeWidth="4.500" strokeLinecap="round" />
  </svg>;
}

export function EmptyCart({ navigate }) {
  const { t } = useTranslation();
  return <div className="empty-cart">
    <div className="empty-cart-panel">
      <CartArt />
      <h2>{t('cartPreview.emptyTitle')}</h2>
      <p>{t('cartPreview.emptyText')}</p>
      <RouteLink to={homeRoute} navigate={navigate} after={{ type: 'top', focus: 'brand' }} className="primary-button">
        {t('emptyCart.continue')}<ChevronRight aria-hidden="true" />
      </RouteLink>
    </div>
  </div>;
}
