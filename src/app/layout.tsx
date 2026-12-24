import type { Metadata, Viewport } from 'next';
import './globals.css';
import { SiteShell } from '@/components/site-shell';
import { cookies } from 'next/headers';
import { getAccountForSession } from '@/lib/server/auth';

export const metadata: Metadata = {
  title: 'BannerSquare — The Open Board',
  description: 'Discover independent brands on one shared advertising board.',
  applicationName: 'BannerSquare',
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#f7f8f2',
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  const account = await getAccountForSession(cookieStore.get('bs_session')?.value ?? '');
  return (
    <html lang="en">
      <body><SiteShell accountEmail={account?.email ?? null}>{children}</SiteShell></body>
    </html>
  );
}
