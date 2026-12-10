import React from 'react';
import { FadeImage } from '../common/FadeImage.jsx';
import { ImageLink } from '../common/ImageLink.jsx';
import { Rail } from '../common/Rail.jsx';

export function CampaignRail({ id, title, items, onImageError }) {
  if (items.length === 0) return null;

  const cards = (copy) => items.map((item) => (
    <li key={copy ? `${copy}-${item.id}` : item.id} className="campaign-tile" data-rail-copy={copy} aria-hidden={copy ? true : undefined}>
      <ImageLink href={item.linkUrl} className="campaign-link" tabIndex={copy ? -1 : undefined}>
        <FadeImage src={item.imageUrl} alt={copy ? '' : item.title || title} loading="lazy" referrerPolicy="no-referrer"
          onError={() => onImageError(item.imageUrl)} />
      </ImageLink>
    </li>
  ));

  return <section id={id} className="store-section campaign-section" aria-labelledby={`${id}-heading`}
    style={items.length > 1 ? {
      '--campaign-first-preview': `url(${JSON.stringify(items[0].imageUrl)})`,
      '--campaign-last-preview': `url(${JSON.stringify(items.at(-1).imageUrl)})`,
    } : undefined}>
    <h2 id={`${id}-heading`} className="sr-only">{title}</h2>
    <Rail label={title} className="campaign-rail" paginate renderCopies={cards}>
      {cards()}
    </Rail>
  </section>;
}
