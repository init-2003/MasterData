import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, X } from 'lucide-react';
import logoUrl from '../../../shared/assets/sptc-wordmark.svg';
import { SocialIcons } from '../components/common/SocialIcons.jsx';
import { LanguageSwitch } from '../components/common/LanguageSwitch.jsx';
import { homeRoute } from '../routes/route.js';
import { useHideOnScroll } from '../services/use-hide-on-scroll.js';
import { RouteLink } from '../components/common/RouteLink.jsx';
import { SearchPanel, minSearchLength } from '../components/search/SearchPanel.jsx';
import { CategoryDrawer } from './CategoryDrawer.jsx';
import { CategoryNav } from './CategoryNav.jsx';
import { HeaderActions } from './HeaderActions.jsx';

const toHome = { type: 'top', focus: 'brand' };

// The header: a thin message bar, then the product types button, search and logo. The account and
// cart blocks stand at the right edge across both rows. It hides while scrolling down.
export function StoreHeader({
  route, navigate, account, cart, cartCount, demo, hasPromotions, types, typeCounts, search, onSearchChange, onSearch, onClearSearch,
}) {
  const { t } = useTranslation();
  const { hidden, instant } = useHideOnScroll();
  // While the search is in use, results show under the box once there is enough to search for.
  // The page around them is dimmed; on a phone it is dimmed as soon as the box is used.
  const [searching, setSearching] = useState(false);
  // Leaving also takes the focus off the box, so touching it again opens the search again.
  const stopSearching = () => {
    setSearching(false);
    document.activeElement?.blur();
  };
  useEffect(() => {
    const leave = () => setSearching(false);
    window.addEventListener('popstate', leave);
    return () => window.removeEventListener('popstate', leave);
  }, []);
  // A click on a bare part of the page names nothing the focus moved to, so the blur below cannot
  // tell it from a tap on a result. The click itself says where it was. Heard before the page acts
  // on it, while what was clicked is still there. The dimmed backdrop closes the search itself.
  useEffect(() => {
    if (!searching) return undefined;
    const leave = (event) => {
      if (event.target.closest('.store-search, .search-backdrop') || document.activeElement?.closest('.store-search')) return;
      setSearching(false);
    };
    document.addEventListener('click', leave, true);
    return () => document.removeEventListener('click', leave, true);
  }, [searching]);
  const term = search.trim();
  const suggesting = searching && term.length >= minSearchLength;
  const className = ['store-topbar', hidden && !searching && 'is-hidden', instant && 'is-instant', searching && 'is-searching', suggesting && 'has-results']
    .filter(Boolean).join(' ');

  return <header className={className}>
    {searching && <div className="search-backdrop" onClick={stopSearching} aria-hidden="true" />}
    <div className="store-container store-head">
      <div className="store-utility">
        <p className="store-announcement"><SocialIcons />{t('header.announcement')}</p>
        <div className="store-utility-end">
          {demo && <span className="store-demo-badge">{t('common.demo')}</span>}
          <LanguageSwitch />
        </div>
      </div>
      <div className="store-topbar-inner">
        <CategoryDrawer route={route} navigate={navigate} account={account} hasPromotions={hasPromotions} types={types}
          typeCounts={typeCounts} />
        <RouteLink to={homeRoute} navigate={navigate} after={toHome} className="store-brand">
          <img className="store-wordmark" src={logoUrl} alt="SPTC" width="246" height="78" />
        </RouteLink>
        <form className="store-search" role="search"
          onSubmit={(event) => {
            stopSearching();
            onSearch(event);
          }}
          // Moving on to something outside the search, as with the Tab key, closes it too.
          onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setSearching(false);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || !searching) return;
            // The browser would otherwise empty a search box on Escape.
            event.preventDefault();
            stopSearching();
          }}>
          <div className="search-box">
            <input type="search" value={search} onFocus={() => setSearching(true)} onChange={(e) => onSearchChange(e.currentTarget.value)}
              placeholder={t('header.searchPlaceholder')} aria-label={t('header.searchLabel')} maxLength={100} />
            {search && <button type="button" className="search-clear" onClick={onClearSearch} aria-label={t('header.clearSearch')}>
              <X aria-hidden="true" />
            </button>}
          </div>
          <button type="submit" className="store-search-submit" aria-label={t('header.search')}><Search aria-hidden="true" /></button>
          {suggesting && <SearchPanel term={term} types={types} typeCounts={typeCounts} navigate={navigate} onPick={stopSearching} />}
        </form>
      </div>
      <HeaderActions account={account} cart={cart} count={cartCount} navigate={navigate} />
    </div>
    <CategoryNav route={route} navigate={navigate} hasPromotions={hasPromotions} types={types} typeCounts={typeCounts} />
  </header>;
}
