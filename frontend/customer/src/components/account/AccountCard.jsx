import React from 'react';

// A framed card of the account pages: its title on the left, and on the right `action`, such as a
// button that opens the whole thing.
export function AccountCard({ title, action, className = '', children }) {
  return <section className={`info-card account-card ${className}`.trim()}>
    <header>
      <h3>{title}</h3>
      {action}
    </header>
    {children}
  </section>;
}
