import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CampaignRail } from '../components/home/CampaignRail.jsx';
import { CarouselSection } from '../components/home/CarouselSection.jsx';
import { Loader } from '../components/common/Loader.jsx';
import { ProductRow } from '../components/product/ProductRow.jsx';

// The first time the home page opens, one white loading screen, as when the site opens, stands over it until the
// promotions are known and the rows near the screen have their products. After that the page shows at once.
let shownBefore = false;
// Past this the page shows anyway, so a slow or failing server does not hold it back.
const giveUpMs = 6000;
// Time for the rows near the screen to begin loading before they are counted.
const graceMs = 300;

// Promotions, then one product row per chosen type.
export function HomePage({ ready = true, slides, onSale, levelPromos, rowTypes, navigate, onImageError, onSelect, onAddToCart }) {
  const { t } = useTranslation();
  const [done, setDone] = useState(shownBefore);
  const [waiting, setWaiting] = useState(() => new Set());
  const [grace, setGrace] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const onWait = useCallback((type, on) => setWaiting((current) => {
    if (current.has(type) === on) return current;
    const next = new Set(current);
    if (on) next.add(type); else next.delete(type);
    return next;
  }), []);

  useEffect(() => {
    if (done || !ready) return undefined;
    const a = setTimeout(() => setGrace(true), graceMs);
    const b = setTimeout(() => setGaveUp(true), giveUpMs);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [done, ready]);
  useEffect(() => {
    if (done || !ready || !((grace && waiting.size === 0) || gaveUp)) return;
    shownBefore = true;
    setDone(true);
  }, [done, ready, grace, waiting, gaveUp]);

  // One shape for both stages, so the loading screen is not made anew when the page behind it starts.
  return <>
    {!done && <div className="loading-screen is-over" aria-busy="true"><Loader instant /></div>}
    {(ready || done) && <div className="is-browse browse-main">
      {(slides.length > 0 || onSale.length > 0 || levelPromos.length > 0) && <div id="promotions" className="store-promotions">
        <CarouselSection slides={slides} onImageError={onImageError} />
        <CampaignRail id="sale" title={t('home.sale')} items={onSale} onImageError={onImageError} />
        <CampaignRail id="level-promotions" title={t('home.level')} items={levelPromos} onImageError={onImageError} />
      </div>}

      {rowTypes.map((type, index) => <ProductRow key={type} index={index} type={type}
        navigate={navigate} onSelect={onSelect} onAddToCart={onAddToCart} onWait={onWait} />)}
    </div>}
  </>;
}
