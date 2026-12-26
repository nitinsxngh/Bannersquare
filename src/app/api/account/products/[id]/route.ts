import { cookies } from 'next/headers';
import { getAccountForSession } from '@/lib/server/auth';
import { isSameOrigin } from '@/lib/server/auth-request';
import { updateOwnedProduct } from '@/lib/server/product-repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ProductEditBody = {
  name?: unknown;
  companyName?: unknown;
  tagline?: unknown;
  website?: unknown;
  category?: unknown;
  description?: unknown;
};

function textField(value: unknown) {
  return typeof value === 'string' ? value.trim() : null;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Invalid request origin.' }, { status: 403 });
  if (Number(request.headers.get('content-length') ?? 0) > 8_192) return Response.json({ error: 'Product details are too large.' }, { status: 413 });

  const token = (await cookies()).get('bs_session')?.value ?? '';
  const account = await getAccountForSession(token);
  if (!account) return Response.json({ error: 'Sign in to edit this product.' }, { status: 401 });

  try {
    const body = await request.json() as ProductEditBody;
    const name = textField(body.name);
    const companyName = textField(body.companyName);
    const tagline = textField(body.tagline);
    const websiteInput = textField(body.website) ?? '';
    const category = textField(body.category);
    const description = textField(body.description);
    if (!name || name.length > 48) return Response.json({ error: 'Product name must be between 1 and 48 characters.' }, { status: 400 });
    if (!companyName || companyName.length > 100) return Response.json({ error: 'Company name must be between 1 and 100 characters.' }, { status: 400 });
    if (!tagline || tagline.length > 255) return Response.json({ error: 'Tagline must be between 1 and 255 characters.' }, { status: 400 });
    if (!category || category.length > 80) return Response.json({ error: 'Category must be between 1 and 80 characters.' }, { status: 400 });
    if (description === null || description.length > 1_000) return Response.json({ error: 'Description must be 1,000 characters or fewer.' }, { status: 400 });
    let website: string | null = null;
    if (websiteInput) {
      try {
        const url = new URL(websiteInput);
        if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Invalid protocol');
        if (websiteInput.length > 2_048) throw new Error('URL is too long');
        website = url.toString();
      } catch {
        return Response.json({ error: 'Enter a valid website URL starting with http:// or https://.' }, { status: 400 });
      }
    }
    const { id } = await params;
    const updated = await updateOwnedProduct(account.id, id, { name, companyName, tagline, website, category, description });
    if (!updated) return Response.json({ error: 'Product not found in your account.' }, { status: 404 });
    return Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: 'Enter valid product details.' }, { status: 400 });
    console.error('Owned product update failed', error);
    return Response.json({ error: 'We could not save the product details. Please try again.' }, { status: 503 });
  }
}
