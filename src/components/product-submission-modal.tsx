'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ProductSubmissionForm } from './product-submission-form';
import { ProductAccessModal } from './product-access-modal';

type ProductSubmissionModalProps = {
  onClose: () => void;
  isAuthenticated: boolean;
  googleReturnPath: string;
};

export function ProductSubmissionModal({ onClose, isAuthenticated, googleReturnPath }: ProductSubmissionModalProps) {
  const router = useRouter();
  const [hasSession, setHasSession] = useState(isAuthenticated);
  const [isClosing, setIsClosing] = useState(false);
  const isClosingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const requestClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(onClose, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 280);
  }, [onClose]);

  useEffect(() => {
    if (!hasSession) return;
    const oldOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      document.body.style.overflow = oldOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [hasSession, requestClose]);

  if (!hasSession) {
    return <ProductAccessModal onClose={onClose} onAuthenticated={() => { setHasSession(true); router.refresh(); }} googleReturnPath={googleReturnPath} />;
  }

  return (
    <div className={`product-modal-backdrop${isClosing ? ' is-closing' : ''}`} onMouseDown={(event) => { if (event.target === event.currentTarget) requestClose(); }}>
      <section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title" tabIndex={-1}>
        <div className="product-modal-heading">
          <div>
            <p className="eyebrow">NEW LISTING</p>
            <h2 id="product-modal-title">Add your product</h2>
            <p>Add your brand details and preview your board listing.</p>
          </div>
          <button className="modal-close" type="button" aria-label="Close product form" onClick={requestClose}>×</button>
        </div>
        <ProductSubmissionForm />
      </section>
    </div>
  );
}
