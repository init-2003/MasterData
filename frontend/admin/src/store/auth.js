import { loginMessage, request } from '../services/api.js';
import { readActivePage } from '../routes/website-image-menus.js';
import { dialog } from '../utils/dialog.js';

export function createAuth() {
  const rememberKey = 'sptc.remembered-username';
  let rememberedUsername = '';
  try { rememberedUsername = localStorage.getItem(rememberKey) || ''; } catch { /* Storage may be unavailable. */ }
  return {
    booting: true,
    user: null,
    csrf: '',
    demo: false,
    username: rememberedUsername,
    rememberUsername: rememberedUsername !== '',
    password: '',
    passwordVisible: false,
    loginBusy: false,
    logoutBusy: false,
    loginError: '',
    get showLogin() { return !this.booting && this.user === null; },
    get showCatalog() { return !this.booting && this.user !== null; },
    get passwordHidden() { return !this.passwordVisible; },
    get passwordType() { return this.passwordVisible ? 'text' : 'password'; },
    get passwordLabel() { return this.passwordVisible ? 'Hide password' : 'Show password'; },
    get loginLabel() { return this.loginBusy ? 'Logging in…' : 'Log in'; },
    async restoreSession() {
      this.applySession(await request('session'));
    },

    applySession(session) {
      this.user = session.user;
      this.csrf = session.csrf;
      this.demo = session.demo;
    },

    togglePassword() { this.passwordVisible = !this.passwordVisible; },
    setRememberUsername(remember) {
      this.rememberUsername = remember;
      if (!remember) { try { localStorage.removeItem(rememberKey); } catch { /* Storage may be unavailable. */ } }
    },

    async signIn() {
      if (this.loginBusy) return;
      this.loginBusy = true;
      this.loginError = '';
      this.dismissToast?.();
      // A successful sign-in keeps the loading screen up this long, so it does not just flash.
      const shown = new Promise((resolve) => setTimeout(resolve, 900));
      try {
        if (!this.csrf) await this.restoreSession();
        if (!this.user) {
          const session = await request('login', {
            body: { username: this.username, password: this.password },
            csrf: this.csrf,
          });
          await shown;
          this.applySession(session);
        }
        try {
          if (this.rememberUsername) localStorage.setItem(rememberKey, this.username.trim());
          else localStorage.removeItem(rememberKey);
        } catch { /* Login remains available without storage. */ }
        this.password = '';
        this.passwordVisible = false;
        this.restoreSidebarPreference();
        this.showToast?.('เข้าสู่ระบบแล้ว');
        if (this.ensureCatalog) {
          if (readActivePage(this.user.username) === 'products') this.ensureCatalog();
        } else {
          this.loadTypes();
          this.loadUnits();
          this.loadProducts(1);
        }
        this.$nextTick(() => {
          if (this.isCompact && this.sidebarOpen) this.$refs.sidebarClose?.focus();
          else (document.getElementById('catalog-heading') ?? document.getElementById('website-images-heading'))?.focus();
        });
      } catch (error) {
        if (error.status === 403) this.csrf = '';
        this.loginError = loginMessage(error);
        this.showToast?.(this.loginError, 'error', { announce: false });
      } finally {
        this.loginBusy = false;
        // The loading screen made the form inert, which dropped focus. Put it back after a failure.
        if (this.loginError) this.$nextTick(() => document.getElementById('password')?.focus());
      }
    },

    async signOut() {
      if (this.logoutBusy) return;
      this.logoutBusy = true;
      try {
        const session = await request('logout', { body: {}, csrf: this.csrf });
        this.clearCatalog();
        this.applySession(session);
        this.showToast?.('ออกจากระบบแล้ว');
        this.$nextTick(() => document.getElementById('username')?.focus());
      } catch (error) {
        if (error.status === 403) {
          try {
            await this.restoreSession();
            if (!this.user) {
              this.clearCatalog();
              this.showToast?.('ออกจากระบบแล้ว');
              return;
            }
          } catch {
            // The visible error below also covers loss of connectivity.
          }
        }
        this.showToast?.('ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง', 'error', { announce: false });
        dialog.fire({ titleText: 'ออกจากระบบไม่สำเร็จ', text: 'กรุณาลองอีกครั้ง' });
      } finally {
        this.logoutBusy = false;
      }
    },

  };
}
