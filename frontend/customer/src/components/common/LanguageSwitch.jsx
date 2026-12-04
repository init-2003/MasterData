import React, { useId, useRef, useState } from 'react';
import { ChevronDown, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { languages, setLanguage } from '../../i18n/index.js';
import { useDismiss } from '../../services/use-dismiss.js';
import { useHoverOpen } from '../../services/use-hover-open.js';

const names = { th: 'Thai', en: 'English' };

// A globe and the name of the language in use. Pointing at it, or pressing it, drops a list of the languages; the one in
// use is dark. Choosing one changes the words of every page at once.
export function LanguageSwitch({ className = '' }) {
  const { t, i18n } = useTranslation();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  useDismiss(open, setOpen, rootRef, buttonRef);
  const { pointAt, pointAway, press } = useHoverOpen(open, setOpen);
  const current = languages.includes(i18n.language) ? i18n.language : 'th';

  return <div ref={rootRef} className={`language-switch ${open ? 'is-open' : ''} ${className}`.trim()} onPointerEnter={pointAt} onPointerLeave={pointAway}>
    <button ref={buttonRef} type="button" className="language-switch-button" aria-haspopup="true" aria-expanded={open}
      aria-controls={listId} aria-label={`${t('common.language')}: ${names[current]}`} onClick={press}>
      <Globe aria-hidden="true" /><span>{names[current]}</span><ChevronDown className="language-switch-arrow" aria-hidden="true" />
    </button>
    <ul id={listId} className="language-switch-list" hidden={!open}>
      {languages.map((code) => <li key={code}>
        <button type="button" lang={code} aria-pressed={current === code}
          onClick={() => { setLanguage(code); setOpen(false); }}>{names[code]}</button>
      </li>)}
    </ul>
  </div>;
}
