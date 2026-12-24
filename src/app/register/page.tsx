import type { Metadata } from 'next';
import { AccountForm } from '@/components/account-form';

export const metadata: Metadata = { title: 'Create account — BannerSquare', robots: { index: false, follow: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const returnTo = next?.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : '/products';
  return <AccountForm mode="register" returnTo={returnTo} />;
}
