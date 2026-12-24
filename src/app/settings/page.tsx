import Link from 'next/link';
import { cookies } from 'next/headers';
import { getAccountForSession } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Settings — BannerSquare' };

export default async function SettingsPage() {
  const token = (await cookies()).get('bs_session')?.value ?? '';
  const account = await getAccountForSession(token);
  if (!account) return <main className="account-page"><section className="account-card"><p className="eyebrow">ACCOUNT SETTINGS</p><h1>Sign in to view your settings</h1><Link className="account-submit account-submit-link" href="/login?next=%2Fsettings">Sign in <span aria-hidden="true">→</span></Link></section></main>;

  return (
    <main className="account-page">
      <section className="account-settings-page">
        <p className="eyebrow">YOUR ACCOUNT</p>
        <h1>Settings</h1>
        <p className="account-intro">Your BannerSquare sign-in details.</p>
        <dl className="account-settings-list"><div><dt>Email address</dt><dd>{account.email}</dd></div><div><dt>Account</dt><dd>Active</dd></div></dl>
        <Link className="account-settings-link" href="/account/products">View your products →</Link>
      </section>
    </main>
  );
}
