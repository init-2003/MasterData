import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, CircleAlert, Grid2X2, List, PackageSearch, RotateCw, X } from 'lucide-react';
import { FilterSelect } from '../components/FilterSelect.jsx';
import { SearchSuggest } from '../components/SearchSuggest.jsx';
import { ProductThumbnail } from '../components/product/ProductThumbnail.jsx';
import { DEFAULT_SORT_LABEL, SORT_OPTIONS } from '../store/product/catalog.js';

function ProductTableCols() {
  return <colgroup>
    <col className="col-code" />
    <col className="col-name" />
    <col className="col-category" />
    <col className="col-unit" />
    <col className="col-price" />
    <col className="col-detail" />
  </colgroup>;
}

// Where the list was scrolled when the page was left, so a browser reload comes back to the same spot.
// The list scrolls inside its own box on wide screens and with the page on narrow ones, so both are kept.
const SCROLL_KEY = 'sptc.product-scroll';

function savedScroll() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY) || 'null');
    return Number.isFinite(saved?.list) && Number.isFinite(saved?.page) ? saved : null;
  } catch { return null; }
}

export function ProductPage({ app }) {
  const listScroll = useRef(null);
  const pendingScroll = useRef(undefined);
  if (pendingScroll.current === undefined) pendingScroll.current = savedScroll();

  useEffect(() => {
    const save = () => {
      try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ list: listScroll.current?.scrollTop ?? 0, page: window.scrollY })); } catch { /* Storage may be unavailable. */ }
    };
    window.addEventListener('pagehide', save);
    return () => window.removeEventListener('pagehide', save);
  }, []);

  // Restore once, as soon as the first list has drawn, before the browser paints it.
  useLayoutEffect(() => {
    const saved = pendingScroll.current;
    if (!saved || !app.catalogLoaded || app.productsBusy) return;
    pendingScroll.current = null;
    try { sessionStorage.removeItem(SCROLL_KEY); } catch { /* Storage may be unavailable. */ }
    if (app.items.length === 0) return;
    if (listScroll.current) listScroll.current.scrollTop = saved.list;
    window.scrollTo(0, saved.page);
  }, [app.items, app.productsBusy, app.catalogLoaded]);

  const [showImages, setShowImages] = useState(() => {
    try { return sessionStorage.getItem('sptc.show-product-images') === 'true'; } catch { return false; }
  });
  const [view, setView] = useState(() => {
    try { return sessionStorage.getItem('sptc.product-view') === 'grid' ? 'grid' : 'table'; } catch { return 'table'; }
  });
  const [customSize, setCustomSize] = useState(() => (
    [10, 20, 50, 100].includes(app.pageSize) ? '' : String(app.pageSize ?? '')
  ));

  const selectPageSize = (size) => {
    setCustomSize('');
    app.changePageSize(size);
  };
  const submitCustomPageSize = (event) => {
    event.preventDefault();
    if (!customSize.trim()) return;
    if (app.changePageSize(customSize) && [10, 20, 50, 100].includes(app.pageSize)) setCustomSize('');
  };

  const loadSuggestions = useCallback((term, signal) => app.suggestProducts(term, signal), [app]);
  // Double-clicking a row or card opens its details, like its "ดูรายละเอียด" button.
  // Pictures and buttons inside keep their own action. The button takes focus first so closing the panel returns to it.
  const openOnDoubleClick = (event, item) => {
    if (event.target.closest('button, a, input, select, textarea, label, [role="button"]')) return;
    window.getSelection()?.removeAllRanges();
    event.currentTarget.querySelector('.detail-button')?.focus();
    app.openProduct(item);
  };
  const changeView = (value) => {
    setView(value);
    try { sessionStorage.setItem('sptc.product-view', value); } catch { /* Continue without saving the preference. */ }
  };
  const toggleImages = (checked) => {
    setShowImages(checked);
    try { sessionStorage.setItem('sptc.show-product-images', String(checked)); } catch { /* Continue without saving the preference. */ }
  };
  return <main className="container-xl catalog-main" aria-labelledby="catalog-heading" inert={app.backgroundInert || undefined}>
    <section className="catalog-panel" aria-label="ค้นหาและดูรายการสินค้า">
      <div className="catalog-heading">
        <h1 id="catalog-heading" className="page-title" tabIndex={-1}>รายการสินค้า</h1>
        {app.demo && <div className="dataset"><span /> ข้อมูลตัวอย่าง</div>}
      </div>
      <div className="catalog-toolbar"><form className="search-form" role="search" onSubmit={(event) => { event.preventDefault(); app.submitSearch(); }}>
        <div className="filter-field filter-field-sort"><span className="filter-field-title" aria-hidden="true">Sort by</span><FilterSelect id="product-sort" label="Sort by" value={app.sortValue} options={SORT_OPTIONS} placeholder={DEFAULT_SORT_LABEL} onChange={(nextValue) => app.changeSort(nextValue)} /></div><div className="filter-field"><span className="filter-field-title" aria-hidden="true">Category</span><FilterSelect id="product-type" label="Category" value={app.selectedType} options={app.types} placeholder="All Categories" disabled={app.typesBusy} describedBy="type-status" onChange={(nextValue) => { app.selectedType = nextValue; app.typeChanged(); }} /></div>
        <div className="filter-field"><span className="filter-field-title" aria-hidden="true">Unit</span><FilterSelect id="product-unit" label="Unit" value={app.selectedUnit} options={app.units} placeholder="All Units" disabled={app.unitsBusy} describedBy="unit-status" onChange={(nextValue) => { app.selectedUnit = nextValue; app.unitChanged(); }} /></div>
        <label className="sr-only" htmlFor="catalog-search">ค้นหาสินค้า</label><SearchSuggest id="catalog-search" inputRef={(element) => { app.$refs.search = element; }} placeholder="Search name or code" value={app.searchInput} onValueChange={(nextValue) => { app.searchInput = nextValue; if (!app.searchInput.trim() && app.search) app.submitSearch(); }} onSearch={() => app.submitSearch()} onPick={(item) => app.searchFor(item.code)} load={loadSuggestions} filterKey={`${app.selectedType}|${app.selectedUnit}`}>{app.searchInput && <button className="search-clear" type="button" onClick={() => app.clearSearch()} aria-label="ล้างคำค้นหา"><X aria-hidden="true" /></button>}</SearchSuggest><button className="button button-primary search-button" type="submit">Search</button>
      </form></div>
      <div id="type-status" className="type-status" aria-live="polite">{app.typesError && <span>โหลดประเภทสินค้าไม่ได้ <button type="button" onClick={() => app.loadTypes()}>ลองอีกครั้ง</button></span>}</div>
      <div id="unit-status" className="type-status" aria-live="polite">{app.unitsError && <span>โหลดหน่วยสินค้าไม่ได้ <button type="button" onClick={() => app.loadUnits()}>ลองอีกครั้ง</button></span>}</div>
      <div className="catalog-view-options">{view === 'table' && <label className="catalog-image-toggle"><input type="checkbox" checked={showImages} onChange={(event) => toggleImages(event.target.checked)} /> แสดงรูปสินค้า</label>}<div className="catalog-view-tools"><button type="button" className="catalog-refresh" onClick={() => app.refreshCatalog()} aria-disabled={app.productsBusy || undefined} aria-label="Refresh product list"><RotateCw aria-hidden="true" className={app.productsBusy ? 'is-spinning' : undefined} /> Refresh</button>{app.showPagination && <nav className="pagination" aria-label="หน้ารายการสินค้า"><button type="button" onClick={() => app.previousPage()} disabled={app.atFirstPage} aria-label="หน้าก่อนหน้า"><ChevronLeft aria-hidden="true" /></button><span aria-live="polite">{app.pageLabel}</span><button type="button" onClick={() => app.nextPage()} disabled={app.atLastPage} aria-label="หน้าถัดไป"><ChevronRight aria-hidden="true" /></button></nav>}<div className="catalog-view-switch" role="group" aria-label="มุมมองรายการสินค้า"><button type="button" aria-pressed={view === 'table'} onClick={() => changeView('table')}><List aria-hidden="true" /> List</button><button type="button" aria-pressed={view === 'grid'} onClick={() => changeView('grid')}><Grid2X2 aria-hidden="true" /> Grid</button></div></div></div>
      {view === 'table' && <div className="catalog-table-header" aria-hidden="true"><table className="product-table"><ProductTableCols /><thead><tr><th scope="col">รหัสสินค้า</th><th scope="col">ชื่อสินค้า</th><th scope="col">ประเภท</th><th scope="col">หน่วย</th><th scope="col" className="price-cell">ราคาขาย</th><th scope="col"><span className="sr-only">รายละเอียด</span></th></tr></thead></table></div>}
      <div className="catalog-list-scroll" ref={listScroll}>
        {view === 'table' ? <div className="table-scroll" aria-busy={app.productsBusy}><table className="product-table"><ProductTableCols /><thead className="desktop-sr-only"><tr><th scope="col">รหัสสินค้า</th><th scope="col">ชื่อสินค้า</th><th scope="col">ประเภท</th><th scope="col">หน่วย</th><th scope="col" className="price-cell">ราคาขาย</th><th scope="col"><span className="sr-only">รายละเอียด</span></th></tr></thead><tbody>
          {app.items.map((item) => <tr key={item.id} onDoubleClick={(event) => openOnDoubleClick(event, item)}><td className="code-cell">{app.display(item.code)}</td><td><div className="catalog-product">{showImages && <ProductThumbnail key={`${item.id}-${app.catalogImageVersion}`} id={item.id} name={item.name} images={item.images} version={app.catalogImageVersion} />}<div className="catalog-product-text"><span className="product-name">{app.display(item.name)}</span><span className="mobile-code">{app.display(item.code)}</span></div></div></td><td className="category-cell">{app.display(item.category)}</td><td className="unit-cell">{app.display(item.unit)}</td><td className="price-cell">{app.price(item.price)}</td><td className="detail-cell"><button className="detail-button" type="button" data-product-id={item.id} onClick={() => app.openProduct(item)} aria-label={app.detailLabel(item)}>ดู<span>รายละเอียด</span><span aria-hidden="true"> ↗</span></button></td></tr>)}
        </tbody></table></div> : <ul className="product-grid" aria-label="รายการสินค้า" aria-busy={app.productsBusy}>{app.items.map((item) => <li className="product-card" key={item.id} onDoubleClick={(event) => openOnDoubleClick(event, item)}><ProductThumbnail key={`${item.id}-${app.catalogImageVersion}`} id={item.id} name={item.name} images={item.images} version={app.catalogImageVersion} large /><div className="product-card-body"><span className="product-card-code">{app.display(item.code)}</span><h3 className="product-card-name">{app.display(item.name)}</h3><div className="product-card-footer"><span className="product-card-price">{app.price(item.price)}</span><button className="detail-button" type="button" data-product-id={item.id} onClick={() => app.openProduct(item)} aria-label={app.detailLabel(item)}>ดูรายละเอียด <span aria-hidden="true">↗</span></button></div></div></li>)}</ul>}
        {app.showListSpinner && <div className="catalog-state" aria-busy="true"><span className="loading-spinner" aria-hidden="true" /></div>}
        {app.showEmpty && <div className="catalog-state" role="status"><PackageSearch aria-hidden="true" /><strong>ไม่พบสินค้า</strong><span>ลองเปลี่ยนคำค้นหา ประเภท หรือหน่วยสินค้า</span></div>}
        {app.catalogError && <div className="catalog-state error-state" role="alert"><CircleAlert aria-hidden="true" /><strong>{app.catalogError}</strong><button className="button button-muted retry-button" type="button" onClick={() => app.refresh()}>ลองอีกครั้ง</button></div>}
      </div>
      {app.showPagination && <div className="table-footer"><span aria-live="polite">{app.resultRange}</span><div className="page-size-control" role="group" aria-label="จำนวนรายการต่อหน้า"><span className="page-size-label">แสดง</span>{[10, 20, 50, 100].map((size) => <button key={size} type="button" className="page-size-chip" aria-pressed={app.pageSize === size} onClick={() => selectPageSize(size)}>{size}</button>)}<form className="page-size-custom" onSubmit={submitCustomPageSize}><label className="sr-only" htmlFor="custom-page-size">กำหนดจำนวนต่อหน้าเอง (กด Enter)</label><input id="custom-page-size" type="number" min={1} max={500} inputMode="numeric" placeholder="กรอกเอง" value={customSize} onChange={(event) => setCustomSize(event.target.value)} /></form></div></div>}
    </section>
  </main>;
}
