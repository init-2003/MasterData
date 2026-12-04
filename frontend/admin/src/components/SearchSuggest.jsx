import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';

const WAIT_MS = 250;

// Bolds every part of text that matches term, ignoring case.
function Highlight({ text, term }) {
  if (!term || !text) return text || '';
  const lower = text.toLocaleLowerCase();
  const needle = term.toLocaleLowerCase();
  const parts = [];
  let from = 0;
  for (let at = lower.indexOf(needle); at !== -1; at = lower.indexOf(needle, from)) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(<strong key={at}>{text.slice(at, at + needle.length)}</strong>);
    from = at + needle.length;
  }
  if (from < text.length) parts.push(text.slice(from));
  return parts;
}

// A search box that lists matching products while typing, like a browser address bar.
// Row 0 searches for the typed words; the other rows hand one product to onPick. The form still submits on Enter
// when no row is chosen, so the box keeps working as a plain search box.
export function SearchSuggest({ id, value, onValueChange, onSearch, onPick, load, filterKey, inputRef, placeholder, children }) {
  const [open, setOpen] = useState(false);
  const [composing, setComposing] = useState(false);
  const [result, setResult] = useState({ term: '', key: '', items: [], total: 0, failed: false });
  const [active, setActive] = useState(-1);
  const term = value.trim();
  const listId = `${id}-suggestions`;
  const ready = result.term === term && result.key === filterKey;
  const rows = ready ? result.items : [];
  const visible = open && term !== '';

  useEffect(() => {
    if (!visible || composing || ready) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      load(term, controller.signal)
        .then(({ items, total }) => { if (!controller.signal.aborted) setResult({ term, key: filterKey, items, total, failed: false }); })
        .catch(() => { if (!controller.signal.aborted) setResult({ term, key: filterKey, items: [], total: 0, failed: true }); });
    }, WAIT_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [visible, composing, ready, term, filterKey, load]);

  const close = () => { setOpen(false); setActive(-1); };
  const choose = (index) => {
    close();
    if (index === 0) onSearch();
    else if (rows[index - 1]) onPick(rows[index - 1]);
  };

  const keyDown = (event) => {
    if (composing) return;
    const last = rows.length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!term) return;
      event.preventDefault();
      if (!open) { setOpen(true); setActive(0); return; }
      setActive((index) => (event.key === 'ArrowDown' ? Math.min(index + 1, last) : Math.max(index - 1, -1)));
    } else if (event.key === 'Enter') {
      if (visible && active >= 0) { event.preventDefault(); choose(active); } else close();
    } else if (event.key === 'Escape') {
      if (visible) { event.preventDefault(); event.stopPropagation(); close(); }
    } else if (event.key === 'Tab') {
      close();
    }
  };

  let status = '';
  if (visible && ready) status = result.failed ? 'Could not load suggestions' : `${result.total} matching products`;
  else if (visible) status = 'Searching…';

  return <div className="field-control search-field search-suggest-wrap"
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}>
    <Search aria-hidden="true" />
    <input id={id} name="q" ref={inputRef} placeholder={placeholder} maxLength={100} value={value} type="search" autoComplete="off"
      role="combobox" aria-autocomplete="list" aria-expanded={visible} aria-controls={listId}
      aria-activedescendant={visible && active >= 0 ? `${listId}-${active}` : undefined}
      onChange={(event) => { onValueChange(event.target.value); setOpen(true); setActive(-1); }}
      onFocus={() => { if (term) setOpen(true); }}
      onCompositionStart={() => setComposing(true)}
      onCompositionEnd={() => setComposing(false)}
      onKeyDown={keyDown} />
    {children}
    <span className="sr-only" role="status">{status}</span>
    {visible && <ul id={listId} className="search-suggest" role="listbox" aria-label="Search suggestions">
      <li id={`${listId}-0`} role="option" aria-selected={active === 0} className={active === 0 ? 'is-active' : undefined}
        onMouseDown={(event) => event.preventDefault()} onClick={() => choose(0)} onMouseEnter={() => setActive(0)}>
        <Search aria-hidden="true" />
        <span className="search-suggest-text">Search “{term}”</span>
        {ready && !result.failed && <span className="search-suggest-count">{result.total} products</span>}
      </li>
      {rows.map((item, index) => <li key={item.id} id={`${listId}-${index + 1}`} role="option" aria-selected={active === index + 1}
        className={active === index + 1 ? 'is-active' : undefined}
        onMouseDown={(event) => event.preventDefault()} onClick={() => choose(index + 1)} onMouseEnter={() => setActive(index + 1)}>
        <span className="search-suggest-text">
          <span className="search-suggest-code"><Highlight text={item.code} term={term} /></span>
          <span className="search-suggest-name"><Highlight text={item.name} term={term} /></span>
        </span>
      </li>)}
      {ready && !result.failed && rows.length === 0 && <li className="search-suggest-note" aria-hidden="true">No matching products</li>}
      {!ready && <li className="search-suggest-note" aria-hidden="true"><span className="loading-spinner" /> Searching…</li>}
      {ready && result.failed && <li className="search-suggest-note" aria-hidden="true">Could not load suggestions</li>}
    </ul>}
  </div>;
}
