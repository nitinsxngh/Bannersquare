import Link from 'next/link';
import { cookies } from 'next/headers';
import { getAccountForSession } from '@/lib/server/auth';
import { listAccountProducts, listAccountSubmissions } from '@/lib/server/product-repository';
import { AccountProductsDashboard } from '@/components/account-products-dashboard';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your products — BannerSquare' };

export default async function AccountProductsPage() {
  const token = (await cookies()).get('bs_session')?.value ?? '';
  const account = await getAccountForSession(token);
  if (!account) return <main className="account-page"><section className="account-card"><p className="eyebrow">YOUR PRODUCTS</p><h1>Sign in to view your products</h1><Link className="account-submit account-submit-link" href="/login?next=%2Faccount%2Fproducts">Sign in <span aria-hidden="true">→</span></Link></section></main>;

  const [products, submissions] = await Promise.all([listAccountProducts(account.id), listAccountSubmissions(account.id)]);
  const listings = [
    ...products.map((product) => ({
      id: product.id,
      name: product.name,
      companyName: product.company_name,
      tagline: product.tagline,
      initials: product.initials,
      voteCount: Number(product.vote_count),
      status: product.status,
      createdAt: product.created_at,
      type: 'listing' as const,
    })),
    ...submissions.map((submission) => ({
      id: submission.id,
      name: submission.product_name,
      companyName: submission.company_name,
      tagline: submission.tagline,
      initials: submission.company_name.slice(0, 1).toUpperCase(),
      voteCount: null,
      status: submission.status,
      createdAt: submission.created_at,
      type: 'submission' as const,
    })),
  ];

  return <main className="account-products-workspace"><AccountProductsDashboard listings={listings} /></main>;
}
