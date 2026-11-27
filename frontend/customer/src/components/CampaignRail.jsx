import React, { useState } from 'react';
import { ImageLink } from './ImageLink.jsx';
import { Rail } from './Rail.jsx';

// Campaign images stacked like fanned cards, three per view on desktop. One card is in front at
// full size: the one pointed at or focused, otherwise the first one in view. An image that fails
// to load is reported so the page can remove it instead of leaving an empty frame.
export function CampaignRail({ id, title, items, onImageError }) {
  const [firstVisible, setFirstVisible] = useState(0);
  const [pointed, setPointed] = useState(null);
  const [focused, setFocused] = useState(null);
  if (items.length === 0) return null;
  const front = Math.min(pointed ?? focused ?? firstVisible, items.length - 1);

  return <section id={id} className="store-section campaign-section" aria-labelledby={`${id}-heading`}>
    <h2 id={`${id}-heading`} className="section-heading">{title}</h2>
    <Rail label={title} className="campaign-rail" onFirstVisible={setFirstVisible}>
      {items.map((item, index) => (
        <li key={item.id} className={index === front ? 'campaign-tile is-front' : 'campaign-tile'}
          // Each card lies under the one before it; the front card is above them all.
          style={{ zIndex: index === front ? items.length + 1 : items.length - index }}
          onPointerEnter={(event) => { if (event.pointerType === 'mouse') setPointed(index); }}
          onPointerLeave={() => setPointed(null)}
          onFocus={() => setFocused(index)}
          onBlur={() => setFocused(null)}>
          <ImageLink href={item.linkUrl} className="campaign-link">
            <img src={item.imageUrl} alt={item.title || title} loading="lazy" referrerPolicy="no-referrer"
              onError={() => onImageError(item.imageUrl)} />
          </ImageLink>
        </li>
      ))}
    </Rail>
  </section>;
}
