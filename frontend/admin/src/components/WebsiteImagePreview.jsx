import React, { useState } from 'react';
import { resolveApiUrl } from '../../../shared/utils/api-base.js';
import { ImageOpener } from './ImageOpener.jsx';
import { LoadingImage } from './LoadingImage.jsx';

export function WebsiteImagePreview({ src, alt, external = false, onLoad, onError, onOpen }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveApiUrl(src);
  const isExternal = external || /^https?:\/\//i.test(src || '');
  if (!resolved || failed) return <div className="website-image-preview website-image-unavailable">ไม่มีภาพตัวอย่าง</div>;
  const picture = <LoadingImage src={resolved} alt={alt} loading="lazy" announce={!onOpen}
    referrerPolicy={isExternal ? 'no-referrer' : undefined}
    onLoad={() => onLoad?.()}
    onError={() => { setFailed(true); onError?.(); }} />;
  return onOpen
    ? <ImageOpener className="website-image-preview" label={`ดูภาพ ${alt || 'ไม่มีชื่อ'} แบบเต็มจอ`} onOpen={onOpen}>{picture}</ImageOpener>
    : <div className="website-image-preview">{picture}</div>;
}
