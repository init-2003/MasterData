import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Image as ImageIcon, Link2, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { DetailDrawer } from '../DetailDrawer.jsx';
import { ImageOpener } from '../ImageOpener.jsx';
import { LoadingImage } from '../LoadingImage.jsx';
import { imageViewer } from '../../utils/image-viewer.js';
import { CharCount } from './CharCount.jsx';

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const input = document.createElement('textarea');
  input.value = text;
  input.style.cssText = 'position:fixed;left:-9999px;top:0';
  const focused = document.activeElement;
  document.body.appendChild(input);
  input.select();
  let copied;
  try { copied = document.execCommand('copy'); } finally { input.remove(); focused?.focus(); }
  if (!copied) throw new Error('Clipboard unavailable');
}

export function ProductDetail({ app }) {
  const [dragSlot, setDragSlot] = useState(null);
  const [copiedSlot, setCopiedSlot] = useState(null);
  const copyTimer = useRef(null);

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const copyCode = async () => {
    try {
      await copyText(app.selectedProduct.code);
      app.showImageToast('คัดลอกรหัสสินค้าแล้ว');
    } catch { app.showImageToast('คัดลอกรหัสสินค้าไม่ได้', 'error'); }
  };

  const copySlotUrl = async (slot, url) => {
    if (!url) return;
    try {
      await copyText(url);
      setCopiedSlot(slot);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopiedSlot(null), 2000);
      app.showImageToast('คัดลอกลิงก์ภาพแล้ว');
    } catch { app.showImageToast('คัดลอกลิงก์ภาพไม่ได้', 'error'); }
  };

  const close = () => app.closeProduct();
  // The pictures the two slots show right now, in the same order of choice as the frames below.
  const viewableImages = () => app.imageSlots.flatMap((image) => {
    if (image.deletePending) return [];
    const urlEdit = app.editingDetail && image.mode === 'url';
    const live = image.urlPending ? (image.urlValid ? image.normalizedUrl : '') : (image.sourceType === 'url' ? image.url : '');
    const src = urlEdit ? live : image.preview || (!image.missing && image.url) || '';
    return src ? [{ slot: image.slot, src, alt: `รูปสินค้าที่ ${image.slot}`, external: urlEdit || image.sourceType === 'url' }] : [];
  });
  const openSlot = (slot, trigger) => {
    const images = viewableImages();
    imageViewer.open(images, images.findIndex((item) => item.slot === slot), trigger);
  };
  const opener = (slot, picture) => <ImageOpener label={`ดูรูปสินค้าที่ ${slot} แบบเต็มจอ`} onOpen={(trigger) => openSlot(slot, trigger)}>{picture}</ImageOpener>;
  const imageConfig = app.productImageConfig ?? { uploadEnabled: true, allowedImageHosts: [], maxImageUrlLength: 200 };

  return <DetailDrawer open={app.detailOpen} headingId="detail-heading" onClose={close}
    onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); setDragSlot(null); }}>
    {() => <>
      <header className="detail-header" data-editing={app.editingDetail || undefined}>
        <div>
          <h2 id="detail-heading" tabIndex={-1} ref={(element) => { app.$refs.detailHeading = element; }}>รายละเอียดสินค้า</h2>
        </div>
        <div className="detail-header-actions">
          <div className="detail-mode-actions" data-editing={app.editingDetail || undefined} key={app.editingDetail ? 'edit' : 'view'}>
            {app.editingDetail ? <>
              <button type="button" className="button button-muted" onClick={() => app.cancelDetailEdit()} disabled={app.savingDetail}>ยกเลิก</button>
              <button type="button" className="button button-primary" onClick={() => app.saveDetail()} disabled={app.savingDetail}>
                {app.savingDetail ? 'กำลังบันทึก…' : 'บันทึก'}
              </button>
            </> : <button type="button" className="button button-primary" onClick={() => app.startDetailEdit()}
              disabled={app.imagesLoading || app.imagesError || app.pricesLoading || !!app.pricesError || app.noteLoading || !!app.noteError || app.shortNoteLoading || !!app.shortNoteError}>
              แก้ไข
            </button>}
          </div>
          <button type="button" className="sidebar-icon-button" ref={(element) => { app.$refs.detailClose = element; }}
            onClick={close} disabled={app.savingDetail} aria-label="ปิดรายละเอียด">
            <X aria-hidden="true" />
          </button>
        </div>
      </header>
      <div className="detail-body">
        <h3 className="detail-name">{app.display(app.selectedProduct.name)}</h3>
        {app.detailSaveError && <p className="inline-error" role="alert">{app.detailSaveError}</p>}
        <section className="product-image-section" aria-label="รูปสินค้า">
          {app.imagesLoading && <p role="status">กำลังโหลดรูปสินค้า…</p>}
          {app.imagesError && <div className="inline-error" role="alert">
            โหลดรูปสินค้าไม่ได้ <button type="button" onClick={() => app.loadImages()}>ลองอีกครั้ง</button>
          </div>}
          <div className="product-images">
            {app.imageSlots.map((image) => {
              const slotMode = image.mode === 'url' ? 'url' : 'upload';
              const isUrlEdit = app.editingDetail && slotMode === 'url';
              const liveUrlPreview = isUrlEdit
                ? (image.urlPending ? (image.urlValid ? image.normalizedUrl : '') : (image.sourceType === 'url' ? image.url : ''))
                : '';
              const showSavedImage = !image.deletePending && !isUrlEdit && !image.preview && !image.missing && Boolean(image.url);
              const hasImage = !image.deletePending && (isUrlEdit ? Boolean(liveUrlPreview) : Boolean(image.preview || showSavedImage));
              const canDropOrClickUpload = app.editingDetail && slotMode === 'upload' && !hasImage && !app.savingDetail && !app.imageBusy;
              const showCurrentUrl = !image.deletePending && Boolean(image.imageUrl) && !image.preview && (!app.editingDetail || slotMode === 'upload');

              return <div className="product-image-card" key={image.slot}>
                <h4 className="image-title">รูปสินค้าที่ {image.slot}</h4>
                {app.editingDetail && <div className="website-image-mode-switch product-image-mode-switch detail-edit-reveal"
                  data-mode={slotMode} role="group" aria-label={`วิธีเพิ่มรูปสินค้าที่ ${image.slot}`}>
                  <button type="button" aria-pressed={slotMode === 'upload'} disabled={app.imageBusy || app.savingDetail}
                    onClick={() => app.switchImageMode(image, 'upload')}>
                    <Upload aria-hidden="true" /> Upload File
                  </button>
                  <button type="button" aria-pressed={slotMode === 'url'} disabled={app.imageBusy || app.savingDetail}
                    onClick={() => app.switchImageMode(image, 'url')}>
                    <Link2 aria-hidden="true" /> Enter Image URL
                  </button>
                </div>}
                <div
                  className={`product-image-frame${hasImage ? ' has-image' : ''}${canDropOrClickUpload ? ' is-editable' : ''}${dragSlot === image.slot ? ' is-dragging' : ''}`}
                  onClick={() => { if (canDropOrClickUpload) document.getElementById(image.inputId)?.click(); }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    if (app.editingDetail && slotMode === 'upload' && !app.savingDetail && !app.imageBusy && event.dataTransfer.types.includes('Files')) {
                      event.dataTransfer.dropEffect = 'copy';
                      setDragSlot(image.slot);
                    }
                  }}
                  onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragSlot(null); }}
                  onDrop={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setDragSlot(null);
                    if (!app.editingDetail || slotMode !== 'upload' || app.savingDetail || app.imageBusy) return;
                    const files = event.dataTransfer.files;
                    if (files.length === 1) app.selectImageFile(files[0], image);
                    else if (files.length > 1) image.error = 'กรุณาวางรูปครั้งละ 1 รูปในแต่ละช่อง';
                  }}
                >
                  {image.deletePending
                    ? <div className="product-image-placeholder">
                      <span className="image-placeholder-badge"><Trash2 aria-hidden="true" /></span>
                      <strong>รูปนี้จะถูกลบเมื่อบันทึก</strong>
                    </div>
                    : isUrlEdit
                      ? (liveUrlPreview
                        ? opener(image.slot, <LoadingImage announce key={liveUrlPreview} src={liveUrlPreview} alt={`ตัวอย่างรูปสินค้าที่ ${image.slot}`}
                          referrerPolicy="no-referrer"
                          onLoad={() => { image.urlPreviewFailed = false; }}
                          onError={() => { image.urlPreviewFailed = true; }} />)
                        : <div className="product-image-placeholder">
                          <span className="image-placeholder-badge"><Link2 aria-hidden="true" /></span>
                          <strong>Enter an image URL to preview</strong>
                          <span>Paste an image URL starting with http:// or https://</span>
                        </div>)
                      : image.preview
                        ? opener(image.slot, <LoadingImage announce src={image.preview} alt={`ตัวอย่างรูปสินค้าที่ ${image.slot} ที่เลือก`} />)
                        : showSavedImage
                          ? opener(image.slot, <LoadingImage announce key={image.thumbUrl || image.url} src={image.thumbUrl || image.url} alt={`รูปสินค้าที่ ${image.slot}`}
                            decoding="async"
                            referrerPolicy={image.sourceType === 'url' ? 'no-referrer' : undefined}
                            onLoad={() => app.imageLoaded(image)}
                            onError={() => app.imageFailed(image)} />)
                          : <div className="product-image-placeholder">
                            <span className="image-placeholder-badge">
                              {app.editingDetail ? <Upload aria-hidden="true" /> : <ImageIcon aria-hidden="true" />}
                            </span>
                            <strong>{app.editingDetail ? 'Click or drag an image here' : 'ยังไม่มีรูปสินค้า'}</strong>
                            {app.editingDetail && <span>JPEG, PNG, WebP, AVIF · Up to 12 MB</span>}
                          </div>}
                </div>
                {showCurrentUrl && <div className="website-image-current-url product-image-current-url">
                  <div className="website-image-current-url-header">
                    <span>ลิงก์ภาพปัจจุบัน</span>
                    <button type="button" className="website-image-copy-button"
                      onClick={() => copySlotUrl(image.slot, image.imageUrl)}
                      aria-label={`คัดลอกลิงก์รูปสินค้าที่ ${image.slot}`}>
                      {copiedSlot === image.slot ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                      <span>{copiedSlot === image.slot ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <code>{image.imageUrl}</code>
                </div>}
                {app.editingDetail && slotMode === 'upload' && <div className="detail-edit-reveal">
                  <label className="website-image-file product-image-url-field">Image file
                    <span className="website-image-file-control">
                      <input id={image.inputId} type="file" accept="image/jpeg,image/png,image/webp,image/avif,.avif"
                        aria-label={`เลือกรูปสินค้าที่ ${image.slot}`}
                        onChange={(event) => app.selectImage(event, image)} disabled={app.imageBusy || app.savingDetail} />
                      <span className="website-image-file-button" aria-hidden="true">Choose File</span>
                      <span className="website-image-file-name" aria-hidden="true">{image.fileName || 'No file chosen'}</span>
                    </span>
                  </label>
                  <div className="image-actions">
                    {image.deletePending
                      ? <button className="button button-muted" type="button" onClick={() => { image.deletePending = false; image.expectedDeletePath = undefined; image.error = ''; app.persistDetailEdit(); }} disabled={app.savingDetail}>
                        <RotateCcw aria-hidden="true" /> ยกเลิกการลบ
                      </button>
                      : (image.pending || image.path || !image.missing) && <button className="button button-danger" type="button"
                        onClick={() => app.stageImageDelete(image)} disabled={app.imageBusy || app.savingDetail}
                        aria-label={image.pending && !image.path ? `ยกเลิกไฟล์ที่เลือกของรูปที่ ${image.slot}` : `ลบรูปที่ ${image.slot}`}>
                        <Trash2 aria-hidden="true" /> {image.pending && !image.path ? 'ยกเลิก' : 'ลบรูป'}
                      </button>}
                  </div>
                  {!imageConfig.uploadEnabled && <p className="inline-error" role="alert">
                    ระบบยังไม่ได้ตั้งค่าโดเมนสำหรับอัปโหลดภาพ (APP_PUBLIC_ORIGIN)
                  </p>}
                </div>}
                {app.editingDetail && slotMode === 'url' && <div className="detail-edit-reveal">
                  <label className="product-image-url-field">Image URL
                    <input type="url" inputMode="url" placeholder="Paste link here"
                      value={image.urlInput ?? ''}
                      disabled={app.imageBusy || app.savingDetail}
                      aria-label={`ลิงก์รูปสินค้าที่ ${image.slot}`}
                      onChange={(event) => app.setImageUrlInput(image, event.currentTarget.value)} />
                  </label>
                  {imageConfig.allowedImageHosts?.length > 0 && <p className="muted website-image-hint">
                    โดเมนที่อนุญาต: {imageConfig.allowedImageHosts.join(', ')}
                  </p>}
                  {!image.error && image.urlPreviewFailed && <p className="website-image-warning" role="status">
                    โหลดตัวอย่างภาพไม่สำเร็จ กรุณาตรวจสอบว่าลิงก์เปิดใช้งานได้ก่อนบันทึก
                  </p>}
                  {(image.deletePending || image.path || !image.missing || image.urlPending) && <div className="image-actions">
                    {image.deletePending
                      ? <button className="button button-muted" type="button" onClick={() => { image.deletePending = false; image.expectedDeletePath = undefined; image.error = ''; app.persistDetailEdit(); }} disabled={app.savingDetail}>
                        <RotateCcw aria-hidden="true" /> ยกเลิกการลบ
                      </button>
                      : (image.path || !image.missing) && <button className="button button-danger" type="button"
                        onClick={() => app.stageImageDelete(image)} disabled={app.imageBusy || app.savingDetail}
                        aria-label={`ลบรูปที่ ${image.slot}`}>
                        <Trash2 aria-hidden="true" /> ลบรูป
                      </button>}
                  </div>}
                </div>}
                {image.error && <p className="inline-error" role="alert">{image.error}</p>}
                {image.message && <p className="image-success" role="status">{image.message}</p>}
              </div>;
            })}
          </div>
          {app.imageSaveMessage && <p className="image-pending" role="status">{app.imageSaveMessage}</p>}
          {app.imageDraftError && <p className="inline-error" role="alert">{app.imageDraftError}</p>}
        </section>
        <section className="detail-general" aria-labelledby="general-heading">
          <h3 id="general-heading" className="detail-section-title">ข้อมูลทั่วไป</h3>
          <dl className="detail-list">
            <div>
              <dt>รหัสสินค้า</dt>
              <dd className="product-code-value">
                <span>{app.display(app.selectedProduct.code)}</span>
                {app.selectedProduct.code && <button className="copy-code-button" type="button" onClick={copyCode} aria-label="คัดลอกรหัสสินค้า">
                  <Copy aria-hidden="true" />
                </button>}
              </dd>
            </div>
            {app.selectedProduct.barcode && <div><dt>บาร์โค้ด</dt><dd>{app.display(app.selectedProduct.barcode)}</dd></div>}
            <div><dt>ประเภท</dt><dd><span className="detail-category">{app.display(app.selectedProduct.category)}</span></dd></div>
            <div><dt>หน่วย</dt><dd>{app.display(app.selectedProduct.unit)}</dd></div>
          </dl>
        </section>
        <section className="price-section" aria-labelledby="price-heading">
          <h3 id="price-heading" className="detail-section-title">ราคาขาย</h3>
          {app.pricesLoading ? <p role="status">กำลังโหลดราคาขาย…</p>
            : app.priceMultiLevel ? (
              app.editingDetail ? <div className="price-levels-editor detail-edit-reveal">
                <div className="price-levels-grid">
                  {app.priceLevels.map((entry) => {
                    const isBase = entry.level === 1;
                    const inputId = isBase ? 'detail-price' : `detail-price-${entry.level}`;
                    const errorId = isBase ? 'price-error' : `price-error-${entry.level}`;
                    const value = isBase ? app.priceInput : (app.levelPriceInputs[entry.level] ?? '');
                    const fieldError = isBase ? app.priceError : (app.levelPriceErrors[entry.level] ?? '');
                    return <div className="price-level-field" key={entry.level}>
                      <label htmlFor={inputId}>{app.priceLevelLabel(entry.level, entry.label)}</label>
                      <input id={inputId} type="text" inputMode="decimal" autoComplete="off" maxLength={16}
                        placeholder={isBase ? undefined : 'ยังไม่ตั้งราคา'}
                        disabled={app.savingDetail} value={value}
                        onChange={(event) => {
                          if (isBase) app.priceInput = event.target.value;
                          else app.levelPriceInputs[entry.level] = event.target.value;
                          app.persistDetailEdit();
                        }}
                        aria-describedby={`price-help ${errorId}`} />
                      <p id={errorId} className="inline-error" role="alert" hidden={!fieldError}>{fieldError}</p>
                    </div>;
                  })}
                </div>
                <p id="price-help" className="muted">กรอกราคาเป็นตัวเลข ทศนิยมไม่เกิน 2 ตำแหน่ง (ระดับ 2–4 เว้นว่างได้หากไม่ตั้งราคา)</p>
              </div> : <dl className="detail-list price-levels-list detail-view-reveal">
                {app.priceLevels.map((entry) => <div key={entry.level}>
                  <dt>{app.priceLevelLabel(entry.level, entry.label)}</dt>
                  <dd className="detail-price-value">{app.price(entry.price)}</dd>
                </div>)}
              </dl>
            ) : (
              app.editingDetail ? <div className="price-editor detail-edit-reveal">
                <label className="sr-only" htmlFor="detail-price">ราคาขาย (บาท)</label>
                <input id="detail-price" type="text" inputMode="decimal" autoComplete="off" maxLength={16}
                  disabled={app.savingDetail} value={app.priceInput}
                  onChange={(event) => { app.priceInput = event.target.value; app.persistDetailEdit(); }}
                  aria-describedby="price-help price-error" />
                <p id="price-help" className="muted">กรอกราคาเป็นตัวเลข ทศนิยมไม่เกิน 2 ตำแหน่ง</p>
                <p id="price-error" className="inline-error" role="alert" hidden={!app.priceError}>{app.priceError}</p>
              </div> : <div className="detail-price detail-view-reveal">{app.price(app.selectedProduct.price)}</div>
            )}
          {app.pricesError && <p className="inline-error" role="alert">
            {app.pricesError} {!app.editingDetail && <button type="button" onClick={() => app.loadPrices()}>ลองอีกครั้ง</button>}
          </p>}
        </section>
        <section className="note-section" aria-labelledby="note-heading">
          <h3 id="note-heading">รายละเอียดสินค้า</h3>
          {app.noteLoading ? <p role="status">กำลังโหลดรายละเอียดสินค้า…</p>
            : app.editingDetail ? <div className="detail-edit-reveal">
              <label className="sr-only" htmlFor="product-note">รายละเอียดสินค้า</label>
              <textarea id="product-note" maxLength={4000} rows={4} disabled={app.savingDetail} value={app.noteInput}
                onChange={(event) => { app.noteInput = event.target.value; app.persistDetailEdit(); }} />
              <CharCount length={app.noteInput.length} limit={4000} />
            </div> : <p className="note-text detail-view-reveal">{app.note || 'ยังไม่มีรายละเอียดสินค้า'}</p>}
          {app.noteError && <p className="inline-error" role="alert">
            {app.noteError} {!app.editingDetail && <button type="button" onClick={() => app.loadNote()}>ลองอีกครั้ง</button>}
          </p>}
        </section>
        <section className="note-section" aria-labelledby="short-note-heading">
          <h3 id="short-note-heading">สรุปรายละเอียดสินค้า</h3>
          {app.shortNoteLoading ? <p role="status">กำลังโหลดสรุปรายละเอียดสินค้า…</p>
            : app.editingDetail ? <div className="detail-edit-reveal">
              <label className="sr-only" htmlFor="product-short-note">สรุปรายละเอียดสินค้า</label>
              <textarea id="product-short-note" maxLength={app.shortNoteLimit} rows={3} disabled={app.savingDetail} value={app.shortNoteInput}
                onChange={(event) => { app.shortNoteInput = event.target.value; app.persistDetailEdit(); }} />
              <CharCount length={app.shortNoteInput.length} limit={app.shortNoteLimit} />
            </div> : <p className="note-text detail-view-reveal">{app.shortNote || 'ยังไม่มีสรุปรายละเอียดสินค้า'}</p>}
          {app.shortNoteError && <p className="inline-error" role="alert">
            {app.shortNoteError} {!app.editingDetail && <button type="button" onClick={() => app.loadShortNote()}>ลองอีกครั้ง</button>}
          </p>}
        </section>
      </div>
    </>}
  </DetailDrawer>;
}
