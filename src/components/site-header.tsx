'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { HeaderSearch } from './header-search';

export function SiteHeader({ accountEmail }: { accountEmail: string | null }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const isAuthenticated = Boolean(accountEmail);

  useEffect(() => {
    if (!menuOpen) return;
    const closeMenu = (event: PointerEvent) => {
      if (event.target instanceof Node && !profileMenuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', closeMenu);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [menuOpen]);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (response.ok) {
        setMenuOpen(false);
        router.refresh();
      }
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="site-header">
      <Link className="brand-mark" href="/" aria-label="BannerSquare home">
        <Image className="brand-logo" src="/brand/bannersquare.svg" width={34} height={34} alt="" priority />
        <span className="brand-wordmark"><span>Banner</span><span>Square</span></span>
      </Link>
      <HeaderSearch />
      <div className="header-actions">
        <nav className="site-nav" aria-label="Main navigation">
          <Link href="/">Board</Link>
          <Link href="/poster">Poster</Link>
          <Link href="/products">Products</Link>
          {!isAuthenticated && <Link href="/login">Sign in</Link>}
        </nav>
        {isAuthenticated
          ? <div className="profile-menu" ref={profileMenuRef}>
              <button className="profile-link profile-button" type="button" onClick={() => setMenuOpen((open) => !open)} aria-label="Open profile menu" aria-haspopup="menu" aria-expanded={menuOpen}>
                <span className="profile-avatar" aria-hidden="true">{accountEmail?.[0]?.toUpperCase() ?? 'A'}</span>
                <span className="profile-name">Account</span>
              </button>
              {menuOpen && <div className="profile-dropdown" role="menu" aria-label="Account menu">
                <p className="profile-dropdown-email">{accountEmail}</p>
                <Link role="menuitem" href="/account/products" onClick={() => setMenuOpen(false)}>Your products</Link>
                <Link role="menuitem" href="/settings" onClick={() => setMenuOpen(false)}>Settings</Link>
                <div className="profile-dropdown-divider" />
                <button role="menuitem" type="button" onClick={signOut} disabled={signingOut}>{signingOut ? 'Signing out…' : 'Log out'}</button>
              </div>}
            </div>
          : <Link className="header-account-link" href="/register">Join</Link>}
      </div>
    </header>
  );
}
