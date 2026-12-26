'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type EditableProduct = {
  id: string;
  name: string;
  companyName: string;
  tagline: string;
  website: string;
  category: string;
  description: string;
};

export function ProductListingEditForm({ product }: { product: EditableProduct }) {
  const router = useRouter();
  const [form, setForm] = useState(product);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  function setField(field: keyof EditableProduct, value: string) {
    setSaved(false);
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const response = await fetch(`/api/account/products/${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(form),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Could not save your changes.');
      setSaved(true);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your changes.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="account-edit-form" onSubmit={submit}>
      <label className="account-edit-field">Product name<input required maxLength={48} value={form.name} onChange={(event) => setField('name', event.target.value)} /><small>Up to 48 characters.</small></label>
      <label className="account-edit-field">Company name<input required maxLength={100} value={form.companyName} onChange={(event) => setField('companyName', event.target.value)} /><small>The brand name shown on the board.</small></label>
      <label className="account-edit-field account-edit-field--wide">Tagline<input required maxLength={255} value={form.tagline} onChange={(event) => setField('tagline', event.target.value)} /><small>A short sentence describing the product.</small></label>
      <label className="account-edit-field">Website<input type="url" maxLength={2048} placeholder="https://example.com" value={form.website} onChange={(event) => setField('website', event.target.value)} /><small>Use a full http or https URL.</small></label>
      <label className="account-edit-field">Category<input required maxLength={80} value={form.category} onChange={(event) => setField('category', event.target.value)} /></label>
      <label className="account-edit-field account-edit-field--wide">Description<textarea rows={6} maxLength={1000} value={form.description} onChange={(event) => setField('description', event.target.value)} /><small>{form.description.length}/1,000 characters.</small></label>
      {error && <p className="account-edit-message account-edit-message--error" role="alert">{error}</p>}
      {saved && <p className="account-edit-message" role="status">Your product details are saved.</p>}
      <div className="account-edit-actions">
        <button className="account-edit-save" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
        <button className="account-edit-cancel" type="button" onClick={() => router.push('/account/products')}>Cancel</button>
      </div>
    </form>
  );
}
