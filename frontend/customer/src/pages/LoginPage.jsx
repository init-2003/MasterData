import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeClosed } from 'lucide-react';
import logoUrl from '../../../shared/assets/sptc-wordmark.svg';
import { LineField } from '../components/common/LineField.jsx';
import { Loader } from '../components/common/Loader.jsx';
import { LogoRows } from '../components/common/LogoRows.jsx';
import { LanguageSwitch } from '../components/common/LanguageSwitch.jsx';
import { StoreFooter } from '../layouts/StoreFooter.jsx';
import { t } from '../i18n/index.js';

// Only the name is remembered, never the password.
const rememberKey = 'sptc.shop.remember-user';
const hourInBangkok = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', hour: 'numeric', hourCycle: 'h23' });
const hourMs = 60 * 60 * 1000;

export function loginGreeting(date = new Date()) {
  const hour = Number(hourInBangkok.format(date));
  if (hour >= 21 || hour < 5) return 'login.greeting.night';
  if (hour >= 17) return 'login.greeting.evening';
  if (hour >= 12) return 'login.greeting.afternoon';
  return 'login.greeting.morning';
}

export function rememberedUser() {
  try {
    return (window.localStorage.getItem(rememberKey) ?? '').slice(0, 50);
  } catch {
    return '';
  }
}

export function rememberUser(name) {
  try {
    if (name) window.localStorage.setItem(rememberKey, name);
    else window.localStorage.removeItem(rememberKey);
  } catch { /* The browser keeps nothing; signing in still works. */ }
}

export function loginError(error) {
  if (error.code === 'invalid_credentials') return t('login.invalidCredentials');
  if (error.code === 'rate_limited') return t('login.rateLimited');
  if (error.code === 'invalid_input') return t('login.invalidInput');
  return t('login.failed');
}

// What is missing from the form, by field.
export function loginProblems(username, password) {
  const problems = {};
  if (!username.trim()) problems.username = t('login.needUser');
  if (!password) problems.password = t('login.needPassword');
  return problems;
}

export function LoginPage({ demo = false, expired = false, onLogin }) {
  const { t: translate, i18n } = useTranslation();
  const [greeting, setGreeting] = useState(loginGreeting);
  const [username, setUsername] = useState(rememberedUser);
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(() => Boolean(rememberedUser()));
  const [visible, setVisible] = useState(false);
  const [problems, setProblems] = useState({});
  const [state, setState] = useState({ busy: false, error: '' });
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => { document.title = translate('login.documentTitle'); }, [translate, i18n.language]);

  useEffect(() => {
    let timer;
    const update = () => {
      clearTimeout(timer);
      const now = new Date();
      setGreeting(loginGreeting(now));
      // Whole hours in Bangkok fall on whole UTC hours.
      timer = setTimeout(update, hourMs - (now.getTime() % hourMs));
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  const type = (setValue, field) => (event) => {
    setValue(event.currentTarget.value);
    setProblems((current) => ({ ...current, [field]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (state.busy) return;
    const missing = loginProblems(username, password);
    setProblems(missing);
    if (missing.username || missing.password) {
      (missing.username ? usernameRef : passwordRef).current?.focus();
      return;
    }
    setState({ busy: true, error: '' });
    try {
      // On success this page is replaced by the shop.
      await onLogin(username.trim(), password);
      rememberUser(remember ? username.trim() : '');
    } catch (error) {
      setPassword('');
      setVisible(false);
      setState({ busy: false, error: loginError(error) });
    }
  };

  return <div className="login-screen">
    <main className="login-page" inert={state.busy}>
      <LanguageSwitch className="login-language" />
      {/* The logo in rows along the foot of the page. */}
      <LogoRows className="login-pattern" />

      <img className="login-wordmark" src={logoUrl} alt="SPTC" width="246" height="78" />
      <div className="login-layout">
        <div className="login-stage">
          <p className="login-hello" aria-hidden="true">{translate(greeting)}</p>
          <div className="login-card">
            <form className="login-form" onSubmit={submit} noValidate>
              <h1>{translate('login.title')}</h1>
              {demo && <p className="store-demo-badge">{translate('common.demo')}</p>}
              {expired && !state.error && <p className="store-alert" role="status">{translate('login.again')}</p>}
              {state.error && <p className="store-alert" role="alert">{state.error}</p>}
              <LineField maxLength={50} id="login-username" name="username" label={translate('login.userLabel')} problem={problems.username}
                inputRef={usernameRef} value={username} onChange={type(setUsername, 'username')} autoComplete="username"
                autoCapitalize="none" spellCheck={false} required />
              <LineField maxLength={50} id="login-password" name="password" label={translate('login.passwordLabel')} problem={problems.password}
                inputRef={passwordRef} type={visible ? 'text' : 'password'} value={password}
                onChange={type(setPassword, 'password')} autoComplete="current-password" autoCapitalize="none"
                spellCheck={false} required>
                <button type="button" className="login-reveal" aria-pressed={visible}
                  aria-label={visible ? translate('login.hide') : translate('login.show')} onClick={() => setVisible((value) => !value)}>
                  {visible ? <Eye aria-hidden="true" /> : <EyeClosed aria-hidden="true" />}
                </button>
              </LineField>
              <label className="login-remember">
                <input type="checkbox" checked={remember}
                  onChange={(event) => {
                    setRemember(event.currentTarget.checked);
                    // Unticking forgets the name at once, as on a shared computer.
                    if (!event.currentTarget.checked) rememberUser('');
                  }} />
                {translate('login.remember')}
              </label>
              <button type="submit" className="primary-button" disabled={state.busy}>
                {translate('login.title')}
              </button>
              <p className="login-help">{translate('login.help')}</p>
            </form>
            <p className="login-band">{translate('login.band')}</p>
          </div>
        </div>
      </div>
    </main>
    <StoreFooter guest />
    {state.busy && <div className="loading-screen login-loading" role="status">
      <Loader silent />
      <span className="sr-only">{translate('login.busy')}</span>
    </div>}
  </div>;
}
