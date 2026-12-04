import React from 'react';
import { useTranslation } from 'react-i18next';
import { CampaignRail } from '../components/home/CampaignRail.jsx';
import { CarouselSection } from '../components/home/CarouselSection.jsx';
import { ProductRow } from '../components/product/ProductRow.jsx';

// Promotions, then one product row per chosen type.
export function HomePage({ slides, onSale, levelPromos, rowTypes, navigate, onImageError, onSelect, onAddToCart }) {
  const { t } = useTranslation();
  return <div className="is-browse browse-main">
    {(slides.length > 0 || onSale.length > 0 || levelPromos.length > 0) && <div id="promotions" className="store-promotions">
      <CarouselSection slides={slides} onImageError={onImageError} />
      <CampaignRail id="sale" title={t('home.sale')} items={onSale} onImageError={onImageError} />
      <CampaignRail id="level-promotions" title={t('home.level')} items={levelPromos} onImageError={onImageError} />
    </div>}

    {rowTypes.map((type, index) => <ProductRow key={type} index={index} type={type}
      navigate={navigate} onSelect={onSelect} onAddToCart={onAddToCart} />)}
  </div>;
}
