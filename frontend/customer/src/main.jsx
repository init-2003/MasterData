import './i18n/index.js';
import './styles/global.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Root } from './Root.jsx';

createRoot(document.getElementById('root')).render(<Root />);
