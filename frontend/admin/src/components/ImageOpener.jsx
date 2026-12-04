import React from 'react';

// Makes a picture clickable. A div keeps the existing button styles of each area away from the picture.
export function ImageOpener({ label, onOpen, className = '', children }) {
  const activate = (event) => {
    event.stopPropagation();
    onOpen(event.currentTarget);
  };
  return <div className={`image-opener ${className}`.trim()} role="button" tabIndex={0} aria-label={label}
    onClick={activate}
    onKeyDown={(event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      activate(event);
    }}>
    {children}
  </div>;
}
