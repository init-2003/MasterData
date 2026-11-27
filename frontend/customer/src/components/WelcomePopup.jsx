import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { ImageLink } from './ImageLink.jsx';

const storageKey = 'sptc.welcome-seen';
// A replaced picture counts as a new banner.
const bannerKey = (banner) => `${banner.id}|${banner.imageUrl}`;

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

  return <dialog ref={dialogRef} className="welcome-popup" aria-label={`แบนเนอร์ต้อนรับ ${position}`}
    onClose={onDismiss}
    onClick={(event) => { if (event.target === dialogRef.current) close(); }}>
    <div className="welcome-popup-frame"
      // Following the link finishes with this banner, which stays open in the other tab.
      onClick={(event) => { if (event.target.closest('a')) setTimeout(close, 0); }}>
      <button type="button" className="welcome-popup-close" onClick={close} aria-label="ปิดแบนเนอร์" autoFocus>
        <X aria-hidden="true" />
      </button>
      <ImageLink href={banner.linkUrl} className="welcome-popup-link">
        <img ref={imageRef} src={banner.imageUrl} alt={banner.title || 'แบนเนอร์ต้อนรับ'}
          referrerPolicy="no-referrer" onLoad={() => setLoaded(true)} onError={() => onImageError?.(banner.imageUrl)} />
      </ImageLink>
    </div>
  </dialog>;
}

// Welcome banners, shown one after another. A closed banner stays closed until the
// customer comes back in a new tab.
export function WelcomePopup({ banners, onImageError }) {
  const [seen, setSeen] = useState(readSeen);
  const index = banners.findIndex((banner) => !seen.includes(bannerKey(banner)));
  if (index < 0) return null;
  const banner = banners[index];

  const dismiss = () => {
    const next = [...seen, bannerKey(banner)];
    setSeen(next);
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Without storage it may show again. */ }
  };

  return <Banner key={bannerKey(banner)} banner={banner} position={`${index + 1} จาก ${banners.length}`}
    onDismiss={dismiss} onImageError={onImageError} />;
}
