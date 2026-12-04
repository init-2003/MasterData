import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react';
import { imageViewer } from '../utils/image-viewer.js';

const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;
const SWIPE_DISTANCE = 50;
const REST = { zoom: 1, x: 0, y: 0 };

export function ImageViewerHost() {
  const state = useSyncExternalStore(imageViewer.subscribe, imageViewer.snapshot);
  // The host leaves when the session ends. Forget any open picture, so it does not reappear after the next sign-in.
  useEffect(() => () => imageViewer.close(), []);
  return state && <ImageViewer images={state.images} start={state.index} />;
}

function ImageViewer({ images, start }) {
  const [index, setIndex] = useState(start);
  const [view, setView] = useState(REST);
  const [failed, setFailed] = useState(false);
  const dialogRef = useRef(null);
  const stageRef = useRef(null);
  const imageRef = useRef(null);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const thumbsRef = useRef(null);
  const image = images[index];
  const many = images.length > 1;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) {
      dialog.showModal();
      // showModal focuses the first button in the markup; start on close instead.
      dialog.querySelector('.image-viewer-close').focus();
    }
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  useEffect(() => {
    thumbsRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [index]);

  const show = (next) => {
    setIndex((next + images.length) % images.length);
    setView(REST);
    setFailed(false);
    pointers.current.clear();
    gesture.current = null;
  };

  // Keeps the picture from being dragged past its own edges.
  const clamp = ({ zoom, x, y }) => {
    if (zoom <= 1) return REST;
    const stage = stageRef.current;
    const picture = imageRef.current;
    const limitX = Math.max(0, ((picture?.offsetWidth ?? 0) * zoom - stage.clientWidth) / 2);
    const limitY = Math.max(0, ((picture?.offsetHeight ?? 0) * zoom - stage.clientHeight) / 2);
    return { zoom, x: Math.min(limitX, Math.max(-limitX, x)), y: Math.min(limitY, Math.max(-limitY, y)) };
  };

  // Zooms so that the point under (clientX, clientY) stays in place. Without a point, zooms about the centre.
  const zoomTo = (nextZoom, clientX, clientY) => setView((old) => {
    const zoom = Math.min(MAX_ZOOM, Math.max(1, nextZoom(old.zoom)));
    const box = stageRef.current.getBoundingClientRect();
    const px = clientX === undefined ? 0 : clientX - box.left - box.width / 2;
    const py = clientY === undefined ? 0 : clientY - box.top - box.height / 2;
    const ratio = zoom / old.zoom;
    return clamp({ zoom, x: px - (px - old.x) * ratio, y: py - (py - old.y) * ratio });
  });
  const zoomIn = () => zoomTo((zoom) => zoom + ZOOM_STEP);
  const zoomOut = () => zoomTo((zoom) => zoom - ZOOM_STEP);

  // React wheel listeners are passive, so the page could not be stopped from scrolling.
  const zoomRef = useRef(zoomTo);
  zoomRef.current = zoomTo;
  useEffect(() => {
    const stage = stageRef.current;
    const wheel = (event) => {
      event.preventDefault();
      zoomRef.current((zoom) => zoom * (event.deltaY < 0 ? 1.2 : 1 / 1.2), event.clientX, event.clientY);
    };
    stage.addEventListener('wheel', wheel, { passive: false });
    return () => stage.removeEventListener('wheel', wheel);
  }, []);

  const spread = () => {
    const [a, b] = [...pointers.current.values()];
    return { distance: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };

  const pointerDown = (event) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    gesture.current = pointers.current.size === 2
      ? { pinch: spread().distance }
      : { startX: event.clientX, startY: event.clientY };
  };

  const pointerMove = (event) => {
    const last = pointers.current.get(event.pointerId);
    if (!last) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const now = spread();
      const previous = gesture.current?.pinch || now.distance;
      gesture.current = { pinch: now.distance };
      zoomTo((zoom) => zoom * (now.distance / previous), now.x, now.y);
      return;
    }
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    setView((old) => (old.zoom > 1 ? clamp({ ...old, x: old.x + dx, y: old.y + dy }) : old));
  };

  const pointerEnd = (event) => {
    if (!pointers.current.delete(event.pointerId)) return;
    const started = gesture.current;
    gesture.current = null;
    if (event.type !== 'pointerup' || view.zoom > 1 || !many || started?.startX === undefined) return;
    const dx = event.clientX - started.startX;
    if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(event.clientY - started.startY)) show(index + (dx < 0 ? 1 : -1));
  };

  const keyDown = (event) => {
    const actions = {
      ArrowLeft: () => many && show(index - 1),
      ArrowRight: () => many && show(index + 1),
      '+': zoomIn,
      '=': zoomIn,
      '-': zoomOut,
      0: () => setView(REST),
    };
    if (!actions[event.key]) return;
    event.preventDefault();
    actions[event.key]();
  };

  return <dialog ref={dialogRef} className="image-viewer" aria-label={`ดูภาพ ${index + 1} จาก ${images.length}`}
    data-many={many || undefined} onKeyDown={keyDown}
    onCancel={(event) => { event.preventDefault(); imageViewer.close(); }}
    onClose={() => { if (imageViewer.snapshot()) imageViewer.close(); }}>
    <div ref={stageRef} className="image-viewer-stage" data-zoomed={view.zoom > 1 || undefined}
      onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd}
      onDoubleClick={(event) => zoomTo((zoom) => (zoom > 1 ? 1 : 2.5), event.clientX, event.clientY)}>
      {failed
        ? <p className="image-viewer-failed" role="status">โหลดภาพไม่สำเร็จ</p>
        : <img key={image.src} ref={imageRef} src={image.src} alt={image.alt || ''} draggable={false}
          referrerPolicy={image.external ? 'no-referrer' : undefined}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}
          onError={() => setFailed(true)} />}
    </div>
    <div className="image-viewer-zoom">
      <button type="button" onClick={zoomIn} aria-label="ซูมเข้า" aria-disabled={view.zoom >= MAX_ZOOM}><Plus aria-hidden="true" /></button>
      <button type="button" onClick={zoomOut} aria-label="ซูมออก" aria-disabled={view.zoom <= 1}><Minus aria-hidden="true" /></button>
    </div>
    <button type="button" className="image-viewer-close" onClick={() => imageViewer.close()} aria-label="ปิดตัวดูภาพ"><X aria-hidden="true" /></button>
    {many && <>
      <button type="button" className="image-viewer-previous" onClick={() => show(index - 1)} aria-label="ภาพก่อนหน้า"><ChevronLeft aria-hidden="true" /></button>
      <button type="button" className="image-viewer-next" onClick={() => show(index + 1)} aria-label="ภาพถัดไป"><ChevronRight aria-hidden="true" /></button>
      <div className="image-viewer-thumbs" ref={thumbsRef}>
        {images.map((item, position) => <button key={`${position}-${item.src}`} type="button" onClick={() => show(position)}
          aria-label={`ดูภาพที่ ${position + 1}`} aria-current={position === index}>
          <img src={item.src} alt="" loading="lazy" referrerPolicy={item.external ? 'no-referrer' : undefined} />
        </button>)}
      </div>
    </>}
  </dialog>;
}
