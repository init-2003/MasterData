import React from 'react';
import { useTranslation } from 'react-i18next';
import logoUrl from '../../../shared/assets/sptc-wordmark.svg';
import { accountRoute, addressRoute, homeRoute, ordersRoute } from '../routes/route.js';
import { LanguageSwitch } from '../components/common/LanguageSwitch.jsx';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { SocialIcons } from '../components/common/SocialIcons.jsx';

const toPage = { type: 'top', focus: 'heading' };
const toShop = { type: 'top', focus: 'brand' };
const accountLinks = [
  { to: accountRoute, label: 'accountMenu.mine' },
  { to: addressRoute, label: 'accountMenu.address' },
  { to: ordersRoute, label: 'accountMenu.orders' },
];

// The foot of every page but the order form. A guest (the sign-in page, which has its own language button) gets no way into the shop. The shop's own details come from the .env through the storefront, and a
// part with nothing to show is left out.
export function StoreFooter({ company = null, navigate, guest = false }) {
  const { t } = useTranslation();
  const logo = <img src={logoUrl} alt="SPTC" width="246" height="78" />;
  return <footer className="store-footer" aria-label={t('footer.label')}>
    {!guest && <div className="store-footer-top"><LanguageSwitch className="language-switch-up" /></div>}
    <div className="store-container store-footer-grid">
      <section className="store-footer-brand">
        {guest
          ? <span className="store-footer-logo">{logo}</span>
          : <RouteLink to={homeRoute} navigate={navigate} after={toShop} className="store-footer-logo">{logo}</RouteLink>}
        <p>{t('footer.about')}</p>
      </section>
      {!guest && <nav className="store-footer-column" aria-labelledby="footer-account">
        <h2 id="footer-account">{t('footer.account')}</h2>
        <ul>{accountLinks.map(({ to, label }) => <li key={label}>
          <RouteLink to={to} navigate={navigate} after={toPage}>{t(label)}</RouteLink>
        </li>)}</ul>
      </nav>}
      {company && <section className="store-footer-column" aria-labelledby="footer-shop">
        <h2 id="footer-shop">{t('footer.shop')}</h2>
        <address>
          {company.name && <p><strong>{company.name}</strong></p>}
          {company.address && <p>{company.address}</p>}
          {company.taxId && <p>{t('footer.taxId', { id: company.taxId })}</p>}
        </address>
      </section>}
      <section className="store-footer-column" aria-labelledby="footer-contact">
        <h2 id="footer-contact">{t('footer.contact')}</h2>
        {company?.phone && <p className="store-footer-phone">{t('footer.phone', { tel: company.phone })}</p>}
        <p className="store-footer-follow">{t('footer.follow')}</p>
        <SocialIcons tone="light" />
      </section>
    </div>
    <p className="store-footer-copy">© {new Date().getFullYear()} SPTC. {t('footer.rights')} · {t('footer.notice')}</p>
  </footer>;
}
