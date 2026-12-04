import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { ImageLink } from '../common/ImageLink.jsx';

const storageKey = 'sptc.welcome-seen';
// A replaced picture counts as a new banner.
const bannerKey = (banner) => `${banner.id}|${banner.imageUrl}`;

export function forgetWelcomeBanners() {
  try { sessionStorage.removeItem(storageKey); } catch { /* Nothing was remembered. */ }
}

function readSeen() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

// One banner in a modal dialog. It appears once its picture has loaded, so no empty box flashes.
function Banner({ banner, position, onDismiss, onImageError }) {
  const { t } = useTranslation();
  const dialogRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const imageRef = useRef(null);

  useEffect(() => {
    // A cached picture can finish loading before React listens for it.
    if (imageRef.current?.complete && imageRef.current.naturalWidth) setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded && !dialogRef.current.open) dialogRef.current.showModal();
  }, [loaded]);

  const close = () => dialogRef.current.close();

  return <dialog ref={dialogRef} className="welcome-popup" aria-label={t('welcome.label', { position })}
    onClose={onDismiss}
    onClick={(event) => { if (event.target === dialogRef.current) close(); }}>
    <div className="welcome-popup-frame"
      // Following the link finishes with this banner, which stays open in the other tab.
      onClick={(event) => { if (event.target.closest('a')) setTimeout(close, 0); }}>
      <button type="button" className="welcome-popup-close" onClick={close} aria-label={t('welcome.close')} autoFocus>
        <X aria-hidden="true" />
      </button>
      <ImageLink href={banner.linkUrl} className="welcome-popup-link">
        <img ref={imageRef} src={banner.imageUrl} alt={banner.title || t('welcome.alt')}
          referrerPolicy="no-referrer" onLoad={() => setLoaded(true)} onError={() => onImageError?.(banner.imageUrl)} />
      </ImageLink>
    </div>
  </dialog>;
}

// Welcome banners, shown one after another. A closed banner stays closed until the
// customer comes back in a new tab.
export function WelcomePopup({ banners, onImageError }) {
  const { t } = useTranslation();
  const [seen, setSeen] = useState(readSeen);
  const index = banners.findIndex((banner) => !seen.includes(bannerKey(banner)));
  if (index < 0) return null;
  const banner = banners[index];

  const dismiss = () => {
    const next = [...seen, bannerKey(banner)];
    setSeen(next);
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Without storage it may show again. */ }
  };

  return <Banner key={bannerKey(banner)} banner={banner} position={t('welcome.position', { n: index + 1, total: banners.length })}
    onDismiss={dismiss} onImageError={onImageError} />;
}
