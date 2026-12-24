import Link from 'next/link';
import { cookies } from 'next/headers';
import { getAccountForSession } from '@/lib/server/auth';
import { listAccountSubmissions } from '@/lib/server/product-repository';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your products — BannerSquare' };

export default async function AccountProductsPage() {
  const token = (await cookies()).get('bs_session')?.value ?? '';
  const account = await getAccountForSession(token);
  if (!account) return <main className="account-page"><section className="account-card"><p className="eyebrow">YOUR PRODUCTS</p><h1>Sign in to view your products</h1><Link className="account-submit account-submit-link" href="/login?next=%2Faccount%2Fproducts">Sign in <span aria-hidden="true">→</span></Link></section></main>;

  const submissions = await listAccountSubmissions(account.id);
  return (
    <main className="account-page">
      <section className="account-products-page">
        <p className="eyebrow">YOUR ACCOUNT</p>
        <h1>Your products</h1>
        <p className="account-intro">Product submissions and their review status.</p>
        {submissions.length ? <div className="account-product-list">
          {submissions.map((product) => <article className="account-product-row" key={product.id}>
            <div><h2>{product.company_name}</h2><p>{product.tagline}</p><small>Submitted {new Date(product.created_at).toLocaleDateString()}</small></div>
            <span className={`submission-status submission-status--${product.status}`}>{product.status.replace('_', ' ')}</span>
          </article>)}
        </div> : <div className="account-products-empty"><p>You haven’t submitted a product yet.</p><Link className="header-account-link" href="/products/new">Add your product</Link></div>}
      </section>
    </main>
  );
}
