import React, { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { productThumbUrl } from '../../../../shared/utils/image-url.js';
import { useFadingDialog } from '../../services/use-fading-dialog.js';
import { ProductImage } from './ProductImage.jsx';

const middle = { x: 0.5, y: 0.5 };

// Where a pointer is over a box, from 0 to 1 each way.
export function pointIn(box, event) {
  const part = (value, start, size) => (size > 0 ? Math.min(1, Math.max(0, (value - start) / size)) : 0.5);
  return { x: part(event.clientX, box.left, box.width), y: part(event.clientY, box.top, box.height) };
}

// Shows the same share of an enlarged picture as the point has of its frame.
function scrollTo(frame, point) {
  frame.scrollLeft = point.x * (frame.scrollWidth - frame.clientWidth);
  frame.scrollTop = point.y * (frame.scrollHeight - frame.clientHeight);
}

// The product's pictures over the whole page. A press on the large one enlarges it, then a
// mouse moves around it by moving and a finger by dragging. It is a modal dialog, so it keeps
// the focus inside, closes on Escape and gives the focus back to the picture that opened it.
export function ImageViewer({ name, images, selected, onSelect, onClosed }) {
  const { t } = useTranslation();
  const { dialogRef, close } = useFadingDialog();
  const frameRef = useRef(null);
  const point = useRef(middle);
  const [zoomed, setZoomed] = useState(false);
  // The picture is the one at its place, not the one with its address: two places can hold the same file.
  const current = images[selected] ? selected : 0;
  const src = images[current];

  // Enlarged round the point that was pressed.
  useLayoutEffect(() => {
    if (zoomed) scrollTo(frameRef.current, point.current);
  }, [zoomed]);

  return <dialog ref={dialogRef} className="image-viewer" aria-labelledby="image-viewer-title" onClose={onClosed}
    onCancel={(event) => {
      event.preventDefault();
      close();
    }}
    // The panel fills the dialog, so a press on the dialog itself is on the dark page around it.
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="image-viewer-panel">
      <button type="button" className="image-viewer-close" onClick={close} aria-label={t('viewer.close')}>
        <X aria-hidden="true" />
      </button>
      <h2 id="image-viewer-title">{name}</h2>
      <div className="image-viewer-body">
        <div className="product-thumbs">
          {images.map((image, index) => (
            <button key={index} type="button" className={index === current ? 'is-active' : undefined}
              aria-pressed={index === current} aria-label={t('viewer.view', { n: index + 1 })}
              onClick={() => {
                setZoomed(false);
                onSelect(index);
              }}>
              <img src={productThumbUrl(image, 160)} alt="" decoding="async" referrerPolicy="no-referrer" />
            </button>
          ))}
        </div>
        <div className="image-viewer-stage">
          <div ref={frameRef} className={zoomed ? 'image-viewer-frame is-zoomed' : 'image-viewer-frame'}>
            <button type="button" className="image-viewer-picture" aria-pressed={zoomed}
              aria-label={zoomed ? t('viewer.zoomOut') : t('viewer.zoomIn')}
              onClick={(event) => {
                // A press from the keyboard has no place on the picture, so it takes the middle.
                point.current = event.detail === 0 ? middle : pointIn(frameRef.current.getBoundingClientRect(), event);
                setZoomed(!zoomed);
              }}
              onPointerMove={(event) => {
                if (!zoomed || event.pointerType !== 'mouse') return;
                scrollTo(frameRef.current, pointIn(frameRef.current.getBoundingClientRect(), event));
              }}>
              {/* The file as uploaded, so it stays sharp when enlarged. */}
              <ProductImage key={`${current}-${src}`} src={src} alt={name} />
            </button>
          </div>
        </div>
      </div>
      <p className="image-viewer-hint" aria-hidden="true">{zoomed ? t('viewer.hintOut') : t('viewer.hintIn')}</p>
    </div>
  </dialog>;
}
