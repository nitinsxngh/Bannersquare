import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { getAccountForSession } from '@/lib/server/auth';
import { getOwnedProduct } from '@/lib/server/product-repository';
import { ProductListingEditForm } from '@/components/product-listing-edit-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit product — BannerSquare' };

export default async function EditAccountProductPage({ params }: { params: Promise<{ id: string }> }) {
  const token = (await cookies()).get('bs_session')?.value ?? '';
  const account = await getAccountForSession(token);
  if (!account) redirect(`/login?next=${encodeURIComponent('/account/products')}`);
  const { id } = await params;
  const product = await getOwnedProduct(account.id, id);
  if (!product) notFound();

  return (
    <main className="account-page">
      <section className="account-edit-card">
        <Link className="account-edit-back" href="/account/products">← Your products</Link>
        <div className="account-edit-heading">
          <div><p className="eyebrow">YOUR LISTING</p><h1>Edit product details</h1><p>Update the information visitors see on your product page.</p></div>
          <span className={`submission-status submission-status--${product.status}`}>{product.status.replace('_', ' ')}</span>
        </div>
        <ProductListingEditForm product={{
          id: product.id,
          name: product.name,
          companyName: product.company_name,
          tagline: product.tagline,
          website: product.website ?? '',
          category: product.category,
          description: product.description,
        }} />
      </section>
    </main>
  );
}
