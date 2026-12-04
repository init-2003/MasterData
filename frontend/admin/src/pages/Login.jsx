import React from 'react';
import { Eye, EyeClosed, FlaskConical, KeyRound, UserRound } from 'lucide-react';
import { Brand } from '../components/Brand.jsx';

export function Login({ app }) {
  return <>
  {app.loginBusy && <div className="signin-loading">
    <span className="loading-spinner" aria-hidden="true" />
    <p role="status">Logging in…</p>
  </div>}
  <main className="login-layout" inert={app.loginBusy || undefined}>
    <Brand />
    <section className="login-card" aria-labelledby="login-heading">
      <h1 id="login-heading">Log in</h1><p className="muted login-description">Use your administrator account</p>
      <form className="login-form" onSubmit={(event) => { event.preventDefault(); app.signIn(); }}>
        <div><label className="field-label" htmlFor="username">Username</label><div className="field-control"><UserRound aria-hidden="true" /><input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck="false" placeholder="Enter username" maxLength={50} required value={app.username} onChange={(event) => { app.username = event.target.value; }} /></div></div>
        <div><label className="field-label" htmlFor="password">Password</label><div className="field-control password-field"><KeyRound aria-hidden="true" /><input id="password" name="password" type={app.passwordType} autoComplete="current-password" placeholder="Enter password" maxLength={50} required value={app.password} onChange={(event) => { app.password = event.target.value; }} /><button className="password-toggle" type="button" onClick={() => app.togglePassword()} aria-label={app.passwordLabel} aria-pressed={app.passwordVisible}>{app.passwordVisible ? <Eye aria-hidden="true" /> : <EyeClosed aria-hidden="true" />}</button></div></div>
        <label className="remember-username"><input type="checkbox" checked={app.rememberUsername} onChange={(event) => app.setRememberUsername(event.target.checked)} /> Remember username</label>
        {app.loginError && <p className="inline-error" role="alert">{app.loginError}</p>}
        <button className="button button-primary login-submit" type="submit" disabled={app.loginBusy}><span>{app.loginLabel}</span></button>
      </form>
      {app.demo && <p className="demo-note"><FlaskConical aria-hidden="true" /> โหมดทดสอบ · ข้อมูลตัวอย่าง</p>}
    </section>
    <p className="login-footnote">Admin Console · ระบบจัดการหลังบ้าน</p>
  </main>
  </>;
}
