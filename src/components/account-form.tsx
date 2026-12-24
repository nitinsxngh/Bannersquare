'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

export function AccountForm({ mode, initialGoogleMessage = '', returnTo = '/products' }: { mode: 'login' | 'register'; initialGoogleMessage?: string; returnTo?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleMessage] = useState(initialGoogleMessage);
  const register = mode === 'register';
  const googleEnabled = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (register && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/auth/${register ? 'register' : 'login'}`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json() as { error?: string; message?: string; authenticated?: boolean };
      if (!response.ok) throw new Error(data.error || 'Please try again.');
      setMessage(data.message || 'Done.');
      if (!register || data.authenticated) {
          router.push(returnTo);
        router.refresh();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Please try again.');
    } finally { setLoading(false); }
  }

  return (
    <main className="account-page">
      <Link className="account-back" href={returnTo}>← Back to board</Link>
      <section className="account-card" aria-labelledby="account-title">
        <p className="eyebrow">BANNERSQUARE ACCOUNT</p>
        <h1 id="account-title">{register ? 'Create your account' : 'Welcome back'}</h1>
        <p className="account-intro">{register ? 'Join the board and manage your product listings.' : 'Sign in to manage your product listings.'}</p>
        <form className="account-form" onSubmit={submit}>
          <label>Email address<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : 1} maxLength={128} value={password} onChange={event => setPassword(event.target.value)} /></label>
          {register && <label>Confirm password<input type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} /></label>}
          {register && <small>Use at least 8 characters.</small>}
          {error && <p className="account-feedback is-error" role="alert">{error}</p>}
          {message && <p className="account-feedback" role="status">{message}</p>}
          <button className="account-submit" type="submit" disabled={loading}>{loading ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <span aria-hidden="true">→</span></button>
        </form>
        {googleEnabled && <><div className="account-divider"><span>or continue with</span></div>
          <a className="google-signin" href={`/api/auth/google?next=${encodeURIComponent(returnTo)}`}><span className="google-g" aria-hidden="true">G</span> Continue with Google</a></>}
        {googleMessage && <p className="account-feedback is-error" role="alert">{googleMessage}</p>}
        <p className="account-switch">{register ? 'Already have an account?' : 'New to BannerSquare?'} <Link href={`${register ? '/login' : '/register'}?next=${encodeURIComponent(returnTo)}`}>{register ? 'Sign in' : 'Create an account'}</Link></p>
      </section>
    </main>
  );
}
