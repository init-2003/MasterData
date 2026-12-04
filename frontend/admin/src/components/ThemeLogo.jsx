import React from 'react';
import lightLogo from '../../../shared/assets/sptc-wordmark.svg';
import darkLogo from '../../../shared/assets/sptc-wordmark-dark.svg';

// Both files are in the page and CSS shows one, so the logo follows the theme button and the system setting.
export function ThemeLogo({ className }) {
  return <>
    <img className={`${className} logo-for-light`} src={lightLogo} alt="SPTC" width="246" height="78" />
    <img className={`${className} logo-for-dark`} src={darkLogo} alt="SPTC" width="246" height="78" />
  </>;
}
