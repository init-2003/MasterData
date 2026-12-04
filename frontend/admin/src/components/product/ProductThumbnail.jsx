import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import { resolveApiUrl } from '../../../../shared/utils/api-base.js';
import { productThumbUrl } from '../../../../shared/utils/image-url.js';
import { adminApiUrl } from '../../services/api.js';
import { ImageOpener } from '../ImageOpener.jsx';
import { imageViewer } from '../../utils/image-viewer.js';

function KnownProductThumbnail({ images, name, large }) {
  const resolved = images.map((entry) => ({
    slot: entry.slot,
    url: resolveApiUrl(entry.url),
    thumb: entry.external ? entry.url : productThumbUrl(resolveApiUrl(entry.url), large ? 480 : 160),
    external: Boolean(entry.external),
  }));
  const [failedSlots, setFailedSlots] = useState({});
  const [index, setIndex] = useState(0);
  const label = name || 'สินค้า';
  const visible = resolved.filter((entry) => !failedSlots[entry.slot]);
  const markFailed = (slot) => setFailedSlots((prev) => (prev[slot] ? prev : { ...prev, [slot]: true }));

  const opener = (current, picture) => <ImageOpener label={`ดูรูป ${label} แบบเต็มจอ`} onOpen={(trigger) => {
    const start = Math.max(0, visible.findIndex((entry) => entry.slot === current.slot));
    imageViewer.open(visible.map((entry) => ({
      src: entry.url,
      alt: `${label} รูปที่ ${entry.slot}`,
      external: entry.external,
    })), start, trigger);
  }}>{picture}</ImageOpener>;

  if (!large) {
    if (visible.length === 0) return <span className="catalog-thumbnail"><ImageOff aria-hidden="true" /></span>;
    if (visible.length > 1) {
      return <span className="catalog-thumbnails">
        {visible.map((entry) => <span className="catalog-thumbnail" key={entry.slot}>
          {opener(entry, <img src={entry.thumb} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => markFailed(entry.slot)} />)}
        </span>)}
      </span>;
    }
    const only = visible[0];
    return <span className="catalog-thumbnail">
      {opener(only, <img src={only.thumb} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => markFailed(only.slot)} />)}
    </span>;
  }

  const current = visible[index % Math.max(1, visible.length)] ?? null;
  const hasTwo = visible.length > 1;
  const step = () => setIndex((value) => (value + 1) % visible.length);

  return <div className="catalog-thumbnail catalog-thumbnail-large">
    {!current ? <ImageOff aria-hidden="true" /> : opener(current, <img key={current.slot} src={current.thumb} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => markFailed(current.slot)} />)}
    {hasTwo && <>
      <button type="button" className="thumbnail-nav thumbnail-prev" onClick={step} aria-label="ดูรูปก่อนหน้า"><ChevronLeft aria-hidden="true" /></button>
      <button type="button" className="thumbnail-nav thumbnail-next" onClick={step} aria-label="ดูรูปถัดไป"><ChevronRight aria-hidden="true" /></button>
      <span className="thumbnail-indicator" aria-hidden="true">{(index % visible.length) + 1}/{visible.length}</span>
    </>}
  </div>;
}

export function ProductThumbnail({ id, version, name, images, large = false }) {
  const knownImages = Array.isArray(images);
  const [slot, setSlot] = useState(1);
  const [slots, setSlots] = useState({ 1: 'loading', 2: 'loading' });
  const slotUrl = (targetSlot) => adminApiUrl('product-image', { id, slot: String(targetSlot), v: String(version) });

  useEffect(() => {
    if (knownImages || typeof Image === 'undefined') return undefined;
    let active = true;
    const probe = new Image();
    probe.referrerPolicy = 'no-referrer';
    probe.onload = () => { if (active) setSlots((prev) => ({ ...prev, 2: 'loaded' })); };
    probe.onerror = () => { if (active) setSlots((prev) => ({ ...prev, 2: 'failed' })); };
    probe.src = adminApiUrl('product-image', { id, slot: '2', v: String(version) });
    return () => { active = false; };
  }, [knownImages, id, version]);

  if (knownImages) {
    return <KnownProductThumbnail images={images} name={name} large={large} />;
  }

  const hasTwoImages = slots[1] === 'loaded' && slots[2] === 'loaded';
  const label = name || 'สินค้า';
  // Wraps a loaded picture so that it opens the viewer with every picture this product has.
  const opener = (shown, picture) => <ImageOpener label={`ดูรูป ${label} แบบเต็มจอ`} onOpen={(trigger) => {
    const available = [1, 2].filter((target) => target === shown || slots[target] === 'loaded');
    imageViewer.open(available.map((target) => ({ src: slotUrl(target), alt: `${label} รูปที่ ${target}`, external: true })), available.indexOf(shown), trigger);
  }}>{picture}</ImageOpener>;

  if (!large) {
    if (hasTwoImages) {
      return <span className="catalog-thumbnails">
        <span className="catalog-thumbnail">{opener(1, <img src={slotUrl(1)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />)}</span>
        <span className="catalog-thumbnail">{opener(2, <img src={slotUrl(2)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />)}</span>
      </span>;
    }
    const primarySlot = slots[1] === 'failed' && slots[2] === 'loaded' ? 2 : 1;
    const failed = slots[primarySlot] === 'failed';
    return <span className="catalog-thumbnail">{failed ? <ImageOff aria-hidden="true" /> : opener(primarySlot, <img src={slotUrl(primarySlot)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onLoad={() => setSlots((prev) => ({ ...prev, [primarySlot]: 'loaded' }))} onError={() => setSlots((prev) => ({ ...prev, [primarySlot]: 'failed' }))} />)}</span>;
  }
  const activeSlot = !hasTwoImages && slots[1] === 'failed' && slots[2] === 'loaded' ? 2 : slot;
  const failed = slots[activeSlot] === 'failed';
  const toggleSlot = () => setSlot((current) => (current === 1 ? 2 : 1));

  return <div className="catalog-thumbnail catalog-thumbnail-large">
    {failed ? <ImageOff aria-hidden="true" /> : opener(activeSlot, <img key={activeSlot} src={slotUrl(activeSlot)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onLoad={() => setSlots((prev) => ({ ...prev, [activeSlot]: 'loaded' }))} onError={() => setSlots((prev) => ({ ...prev, [activeSlot]: 'failed' }))} />)}
    {hasTwoImages && <>
      <button type="button" className="thumbnail-nav thumbnail-prev" onClick={toggleSlot} aria-label="ดูรูปก่อนหน้า"><ChevronLeft aria-hidden="true" /></button>
      <button type="button" className="thumbnail-nav thumbnail-next" onClick={toggleSlot} aria-label="ดูรูปถัดไป"><ChevronRight aria-hidden="true" /></button>
      <span className="thumbnail-indicator" aria-hidden="true">{activeSlot}/2</span>
    </>}
  </div>;
}
