'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';

type ProductAccessModalProps = {
  onClose: () => void;
  onAuthenticated: () => void;
  googleReturnPath: string;
  headingTitle?: string;
  signInDescription?: string;
  registerDescription?: string;
  successMessage?: string;
  googleEnabled?: boolean;
};

const subscribeToMount = () => () => {};
const getMountedSnapshot = () => true;
const getServerSnapshot = () => false;

export function ProductAccessModal({ onClose, onAuthenticated, googleReturnPath, headingTitle = 'Sign in to add a product', signInDescription = 'Sign in or create an account to continue to product submission.', registerDescription = 'Create an account to submit a product for review.', successMessage = 'Signed in. Opening the product form…', googleEnabled = false }: ProductAccessModalProps) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const portalReady = useSyncExternalStore(subscribeToMount, getMountedSnapshot, getServerSnapshot);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const closeTimer = useRef<number | null>(null);
  const finishTimer = useRef<number | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsClosing(true);
    closeTimer.current = window.setTimeout(() => onCloseRef.current(), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 280);
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
      if (finishTimer.current !== null) window.clearTimeout(finishTimer.current);
    };
  }, [requestClose]);

  function authenticated() {
    setMessage(successMessage);
    finishTimer.current = window.setTimeout(() => {
      router.refresh();
      onAuthenticated();
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const register = mode === 'register';
    if (register && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      const data = await response.json() as { error?: string; message?: string; authenticated?: boolean };
      if (!response.ok) throw new Error(data.error || 'Please try again.');
      if (!register || data.authenticated) authenticated();
      else setMessage(data.message || 'Check your email to confirm your account, then sign in.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function switchMode(nextMode: 'login' | 'register') {
    setMode(nextMode);
    setError('');
    setMessage('');
  }

  const register = mode === 'register';
  const modal = (
    <div className={`product-modal-backdrop${isClosing ? ' is-closing' : ''}`} onMouseDown={(event) => { if (event.target === event.currentTarget) requestClose(); }}>
      <section className="product-modal access-modal" role="dialog" aria-modal="true" aria-labelledby="access-modal-title" tabIndex={-1}>
        <div className="product-modal-heading">
          <div>
            <p className="eyebrow">BANNERSQUARE ACCOUNT</p>
            <h2 id="access-modal-title">{register ? 'Create your account' : headingTitle}</h2>
            <p>{register ? registerDescription : signInDescription}</p>
          </div>
          <button className="modal-close" type="button" aria-label="Close account panel" onClick={requestClose}>×</button>
        </div>

        <div className="access-tabs" role="tablist" aria-label="Account options">
          <button type="button" role="tab" aria-selected={!register} className={!register ? 'is-active' : ''} onClick={() => switchMode('login')}>Sign in</button>
          <button type="button" role="tab" aria-selected={register} className={register ? 'is-active' : ''} onClick={() => switchMode('register')}>Create account</button>
        </div>

        <form className="account-form access-form" onSubmit={submit}>
          <label>Email address<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {register && <label>Confirm password<input type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>}
          {error && <p className="account-feedback is-error" role="alert">{error}</p>}
          {message && <p className="account-feedback" role="status">{message}</p>}
          <button className="account-submit" type="submit" disabled={loading}>{loading ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <span aria-hidden="true">→</span></button>
        </form>

        {googleEnabled && <><div className="account-divider"><span>or continue with</span></div>
          <a className="google-signin" href={`/api/auth/google?next=${encodeURIComponent(googleReturnPath)}`}><span className="google-g" aria-hidden="true">G</span> Continue with Google</a></>}
      </section>
    </div>
  );
  // Vote controls live inside isolated board tiles; portal the drawer to the
  // document root so no tile stacking context can paint above the backdrop.
  return portalReady ? createPortal(modal, document.body) : null;
}
