import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const projectRoot = path.resolve(import.meta.dirname, '..');

function connectSrcPolicy(apiBaseUrl) {
  const raw = (apiBaseUrl || '').trim();
  if (raw) {
    try {
      return `'self' ${new URL(raw).origin}`;
    } catch { /* Fallback below. */ }
  }
  return `'self' http://api.localhost:8094 https:`;
}

function cspPlugin(apiBaseUrl) {
  return {
    name: 'sptc-csp-connect-src',
    transformIndexHtml(html) {
      return html.replace('__CONNECT_SRC__', connectSrcPolicy(apiBaseUrl));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, 'VITE_');
  const apiBaseUrl = process.env.VITE_API_BASE_URL || env.VITE_API_BASE_URL || '';
  // Pages have their own paths, so files are addressed from the site root, or from APP_BASE_PATH
  // when the shop lives in a subfolder. The same setting is read by deploy/router.php.
  const rawBasePath = process.env.APP_BASE_PATH ?? loadEnv(mode, projectRoot, 'APP_BASE_PATH').APP_BASE_PATH ?? '';
  const basePath = rawBasePath.trim().replace(/^\/+|\/+$/g, '');
  return {
    root: 'customer',
    envDir: projectRoot,
    envPrefix: 'VITE_',
    base: basePath ? `/${basePath}/` : '/',
    esbuild: { jsx: 'automatic' },
    plugins: [react(), tailwindcss(), cspPlugin(apiBaseUrl)],
    build: { outDir: '../../public/customer', emptyOutDir: false },
  };
});
