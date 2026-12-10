import React, { useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppRoutes } from './routes/AppRoutes.jsx';
import { Toast } from './components/Toast.jsx';
import { ImageViewerHost } from './components/ImageViewer.jsx';
import { createAppStore } from './store/store.js';
import { request } from './services/api.js';
import { startKeepAlive } from './services/session-keepalive.js';

export function App() {
  const store = useMemo(() => createAppStore(), []);
  useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  const { app } = store;
  useEffect(() => { app.init(); return () => app.destroy(); }, [app]);
  // While signed in and working, the session is kept alive; if the server says it has ended, the page shows it.
  const signedIn = Boolean(app.user);
  useEffect(() => {
    if (!signedIn) return undefined;
    return startKeepAlive({
      ping: async () => {
        const session = await request('session');
        if (session.user === null) {
          app.clearCatalog();
          app.applySession(session);
          app.loginError = 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง';
          app.showToast?.(app.loginError, 'error', { announce: false });
        }
      },
    });
  }, [signedIn, app]);
  return <>
    <AppRoutes app={app} />
    {app.user && <ImageViewerHost />}
    <Toast
      message={app.imageToast}
      type={app.imageToastType}
      version={app.imageToastVersion}
      announce={app.imageToastAnnounce}
      onDismiss={() => app.dismissToast()}
      returnFocus={() => {
        if (!app.user) document.getElementById('username')?.focus();
        else if (app.detailOpen) app.$refs.detailHeading?.focus();
        else (document.getElementById('website-image-editor-heading') ?? app.$refs.search ?? document.getElementById('website-images-heading'))?.focus();
      }}
    />
  </>;
}
