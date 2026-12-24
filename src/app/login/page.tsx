import type { Metadata } from 'next';
import { AccountForm } from '@/components/account-form';

export const metadata: Metadata = { title: 'Sign in — BannerSquare', robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ google?: string; next?: string }> }) {
  const { google, next } = await searchParams;
  const initialGoogleMessage = google === 'unconfigured'
    ? 'Google sign-in is not configured yet.'
    : google === 'error' ? 'Google sign-in could not be completed. Please try again.' : '';
  const returnTo = next?.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : '/products';
  return <AccountForm mode="login" initialGoogleMessage={initialGoogleMessage} returnTo={returnTo} />;
}
