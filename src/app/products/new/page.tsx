import Link from 'next/link';
import { ProductSubmissionForm } from '@/components/product-submission-form';

export const metadata = {
  title: 'Launch a product — BannerSquare',
  description: 'Create a product listing and preview your BannerSquare board spot.',
};

export default function NewProductPage() {
  return (
    <main className="launch-page">
      <div className="launch-wrap">
        <Link className="launch-back" href="/products"><span aria-hidden="true">←</span> Products</Link>
        <div className="launch-intro">
          <div className="launch-kicker"><span>NEW PRODUCT</span><span className="launch-dot" /> <span>LIST YOUR BRAND</span></div>
          <h1>Put your product<br /><em>on the board.</em></h1>
          <p>Share what you’re making with people who are looking for their next favorite thing.</p>
        </div>
        <ProductSubmissionForm />
      </div>
    </main>
  );
}
