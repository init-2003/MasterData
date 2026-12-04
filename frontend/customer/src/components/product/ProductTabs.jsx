import React from 'react';
import { useTranslation } from 'react-i18next';

// "Name: value", with a space after the colon, so a web address or a time stays as text.
const labelled = /^([^:：]{1,30}?)\s*[:：]\s+(\S.*)$/;

// The description as it was typed: lines of the form "name: value" that follow one another
// become a table, and everything else stays as text.
export function descriptionBlocks(note) {
  const blocks = [];
  for (const line of String(note ?? '').split(/\r?\n/)) {
    const match = line.trim().match(labelled);
    const last = blocks.at(-1);
    if (match) {
      if (last?.rows) last.rows.push([match[1], match[2]]);
      else blocks.push({ rows: [[match[1], match[2]]] });
    } else if (last && !last.rows) {
      last.text += `\n${line}`;
    } else {
      blocks.push({ text: line });
    }
  }
  return blocks.map((block) => (block.rows ? block : { text: block.text.trim() })).filter((block) => block.rows || block.text);
}

function Rows({ rows }) {
  return <dl className="product-spec">
    {rows.map(([name, value], index) => <div key={`${index}-${name}`}><dt>{name}</dt><dd>{value}</dd></div>)}
  </dl>;
}

function Details({ note }) {
  const { t } = useTranslation();
  const blocks = descriptionBlocks(note);
  if (blocks.length === 0) return <p className="product-note-empty">{t('product.noDetails')}</p>;
  return blocks.map((block, index) => (block.rows
    ? <Rows key={index} rows={block.rows} />
    : <div key={index} className="product-note"><p>{block.text}</p></div>));
}

// What there is to read about the product, under its heading styled as a tab. There is only
// the one, so it cannot be pressed.
export function ProductTabs({ note }) {
  const { t } = useTranslation();
  return <section className="product-tabs" aria-labelledby="product-details-heading">
    <div className="product-tab-list">
      <h3 id="product-details-heading">{t('product.details')}</h3>
    </div>
    <div className="product-section-body"><Details note={note} /></div>
  </section>;
}
