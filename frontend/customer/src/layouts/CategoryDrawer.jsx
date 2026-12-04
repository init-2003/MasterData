import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Menu, X } from 'lucide-react';
import { number } from '../../../shared/utils/format.js';
import { accountRoute, homeRoute, listRoute } from '../routes/route.js';
import { leaveMs, prefersReducedMotion } from '../utils/motion.js';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { categoryEntries } from '../utils/categories.js';
import { AccountMenuContent } from './AccountDropdown.jsx';

const toList = { type: 'top', focus: 'heading' };
const toHome = { type: 'top', focus: 'brand' };
const drawerTabs = [
  { key: 'menu', label: 'drawer.menu' },
  { key: 'account', label: 'drawer.account' },
];

function TypeLink({ to, navigate, current, count, children }) {
  return <li>
    <RouteLink className="category-drawer-type" to={to} navigate={navigate} after={toList} aria-current={current ? 'page' : undefined}>
      <span>{children}</span>
      {count != null && <span className="sr-only">({number.format(count)})</span>}
      <ChevronRight aria-hidden="true" />
    </RouteLink>
  </li>;
}

// A button in the header opens the product types in a panel from the left. A modal
// dialog keeps the focus inside, closes on Escape and gives the focus back to the button.
export function CategoryDrawer({ route, navigate, account, hasPromotions, types, typeCounts = [] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('menu');
  const drawerId = useId();
  const dialogRef = useRef(null);
  // The panel slides out first and the dialog closes after it. Until then the page behind is
  // out of reach, so the focus a new list asks for is given once the dialog has closed.
  const timer = useRef(0);
  const focusAfter = useRef('');
  // Both use only refs, so they stay the same from one render to the next.
  const finish = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = 0;
    const dialog = dialogRef.current;
    // Cleared even when the browser has already closed the dialog by itself, as a second Escape can.
    dialog?.classList.remove('is-closing');
    if (!dialog?.open) return;
    dialog.close();
    if (focusAfter.current) document.querySelector(focusAfter.current)?.focus({ preventScroll: true });
    focusAfter.current = '';
  }, []);
  const close = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog?.open || timer.current) return;
    if (prefersReducedMotion()) {
      finish();
      return;
    }
    dialog.classList.add('is-closing');
    timer.current = setTimeout(finish, leaveMs);
  }, [finish]);
  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (open && !dialogRef.current.open) dialogRef.current.showModal();
  }, [open]);

  // The browser's back and forward buttons change the page under the panel.
  useEffect(() => { close(); }, [route, close]);

  const activeType = route.view === 'list' ? route.type : '';
  const entries = categoryEntries(types, typeCounts, activeType);
  if (entries.length === 0 && !hasPromotions && !account) return null;

  return <>
    <button type="button" className="category-drawer-button" aria-haspopup="dialog" aria-expanded={open}
      aria-label={t('drawer.open')} onClick={() => { setTab('menu'); setOpen(true); }}>
      <Menu aria-hidden="true" />
    </button>
    <dialog ref={dialogRef} className="category-drawer" aria-label={t('drawer.shop')} onClose={() => {
        finish();
        setOpen(false);
      }}
      // Escape slides the panel out like the other ways of closing it.
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        const link = event.target.closest('a');
        // A type's list takes the focus on its heading; the home page and promotions do not.
        if (link?.matches('.category-drawer-type')) focusAfter.current = '#catalog-heading';
        // The panel fills the dialog, so a press on the dialog itself is on the dark page around it.
        if (link || event.target === event.currentTarget) close();
      }}>
      <div className="category-drawer-panel">
        <header>
          <div className="category-drawer-tabs" role="tablist" aria-label={t('drawer.shop')} onKeyDown={(event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === 'Home' ? 'menu' : event.key === 'End' ? 'account' : tab === 'menu' ? 'account' : 'menu';
            setTab(next);
            document.getElementById(`${drawerId}-${next}-tab`)?.focus();
          }}>
            {drawerTabs.map(({ key, label }) => <button key={key} type="button" id={`${drawerId}-${key}-tab`}
              role="tab" aria-selected={tab === key} aria-controls={`${drawerId}-${key}`} tabIndex={tab === key ? 0 : -1}
              onClick={() => {
                // A signed-in customer's account tab goes straight to the account page; with no sign-in it shows the notice.
                if (key === 'account' && account) {
                  focusAfter.current = '#catalog-heading';
                  navigate(accountRoute, { after: toList });
                  close();
                  return;
                }
                setTab(key);
              }}>{t(label)}</button>)}
          </div>
          <button type="button" className="category-drawer-close" onClick={close} aria-label={t('drawer.close')}>
            <X aria-hidden="true" />
          </button>
        </header>
        <div id={`${drawerId}-menu`} role="tabpanel" aria-labelledby={`${drawerId}-menu-tab`} hidden={tab !== 'menu'}>
          <nav aria-label={t('drawer.choose')}>
            <ul>
              <li>
                <RouteLink className={hasPromotions ? 'category-drawer-promo' : 'category-drawer-home'} to={homeRoute}
                  navigate={navigate} after={hasPromotions ? { type: 'promotions' } : toHome}
                  aria-current={route.view === 'home' ? 'page' : undefined}>
                  <span>{hasPromotions ? t('common.promotions') : t('common.home')}</span>
                  <ChevronRight aria-hidden="true" />
                </RouteLink>
              </li>
              {entries.map((entry) => <TypeLink key={entry.name} to={listRoute({ type: entry.name })} navigate={navigate}
                count={entry.count} current={activeType === entry.name}>{entry.name}</TypeLink>)}
            </ul>
          </nav>
        </div>
        <div id={`${drawerId}-account`} className="category-drawer-account" role="tabpanel"
          aria-labelledby={`${drawerId}-account-tab`} hidden={tab !== 'account'}>
          {account
            ? <AccountMenuContent customer={account.customer} navigate={navigate} onSignOut={() => { close(); account.signOut(); }} />
            : <p>{t('header.signInNotice')}</p>}
        </div>
      </div>
    </dialog>
  </>;
}
