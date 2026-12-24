'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';

export function ProductSubmissionForm() {
  const [company, setCompany] = useState('');
  const [name, setName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [tagline, setTagline] = useState('');
  const [website, setWebsite] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Design & lifestyle');
  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [logo, setLogo] = useState<File | null>(null);
  const [screenshots, setScreenshots] = useState<File[]>([]);
  const [logoUrl, setLogoUrl] = useState('');
  const [screenshotUrls, setScreenshotUrls] = useState<string[]>([]);
  const [uploadError, setUploadError] = useState('');
  const [submissionError, setSubmissionError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const idempotencyKeyRef = useRef<string | null>(null);

  useEffect(() => () => { if (logoUrl) URL.revokeObjectURL(logoUrl); }, [logoUrl]);
  useEffect(() => () => screenshotUrls.forEach((url) => URL.revokeObjectURL(url)), [screenshotUrls]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmissionError('');
    setIsSubmitting(true);
    idempotencyKeyRef.current ??= crypto.randomUUID();
    const payload = new FormData();
    payload.set('name', name);
    payload.set('company', company);
    payload.set('contactEmail', contactEmail);
    payload.set('tagline', tagline);
    payload.set('website', website);
    payload.set('description', description);
    payload.set('category', category);
    if (logo) payload.set('logo', logo);
    screenshots.forEach((screenshot) => payload.append('screenshots', screenshot));
    try {
      const response = await fetch('/api/submissions', { method: 'POST', headers: { 'idempotency-key': idempotencyKeyRef.current }, body: payload });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'We could not save the submission. Please try again.');
      setSubmitted(true);
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : 'We could not save the submission. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleScreenshotSelect(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const picked = Array.from(input.files ?? []);
    input.value = '';
    if (picked.length === 0) return;

    const keys = new Set(screenshots.map((file) => `${file.name}:${file.size}:${file.lastModified}`));
    const next = [...screenshots];
    let tooLarge = false;
    let tooMany = false;
    let duplicates = false;

    for (const file of picked) {
      const key = `${file.name}:${file.size}:${file.lastModified}`;
      if (keys.has(key)) { duplicates = true; continue; }
      keys.add(key);
      if (file.size > 5 * 1024 * 1024) { tooLarge = true; continue; }
      if (next.length >= 5) { tooMany = true; continue; }
      next.push(file);
    }

    setScreenshots(next);
    setScreenshotUrls(next.map((file) => URL.createObjectURL(file)));
    setUploadError(tooMany ? 'You can add up to 5 screenshots.' : tooLarge ? 'Screenshots larger than 5 MB were skipped.' : duplicates ? 'Those screenshots are already selected.' : '');
  }

  function removeScreenshot(index: number) {
    const next = screenshots.filter((_, currentIndex) => currentIndex !== index);
    setScreenshots(next);
    setScreenshotUrls(next.map((file) => URL.createObjectURL(file)));
  }

  function moveToStep(nextStep: number) {
    if (nextStep > step && !formRef.current?.reportValidity()) return;
    if (nextStep === 3 && screenshots.length < 3) {
      setUploadError('Add at least 3 screenshots to continue.');
      setStep(2);
      return;
    }
    if (submitted && nextStep !== step) setSubmitted(false);
    setUploadError('');
    setStep(nextStep);
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (currentIndex + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
      moveToStep(nextIndex + 1);
      document.getElementById(`submission-tab-${nextIndex + 1}`)?.focus();
    }
  }

  return (
    <div className="submission-layout">
      <section className="submission-panel" aria-labelledby="submission-title">
        <div className="submission-panel-heading">
          <p className="submission-eyebrow">PRODUCT SUBMISSION <span>{step} / 3</span></p>
          <div className="submission-stepper" role="tablist" aria-label="Product submission steps">
            {['Product details', 'Brand & media', 'Review'].map((label, index) => (
              <button key={label} id={`submission-tab-${index + 1}`} type="button" role="tab" aria-controls="submission-step-panel" aria-selected={step === index + 1} tabIndex={step === index + 1 ? 0 : -1} className={`submission-step${step === index + 1 ? ' is-active' : ''}${step > index + 1 ? ' is-done' : ''}`} onClick={() => moveToStep(index + 1)} onKeyDown={(event) => handleTabKeyDown(event, index)}>
                <span>{step > index + 1 ? '✓' : `0${index + 1}`}</span>{label}
              </button>
            ))}
          </div>
          <h2 id="submission-title">{step === 1 ? 'Tell us what you’re launching' : step === 2 ? 'Add the visuals' : 'Review your listing'}</h2>
          <p className="submission-help">{step === 1 ? 'Start with the name and short description visitors will see.' : step === 2 ? 'Add more context and upload 3–5 product screenshots.' : 'Make sure everything looks right before you submit.'}</p>
        </div>
        {submitted ? (
          <div className="review-state" id="submission-step-panel" role="tabpanel" aria-labelledby={`submission-tab-${step}`}>
            <span className="review-check" aria-hidden="true">✓</span>
            <h3>Submitted for review</h3>
            <p>Thanks for sharing your product. We’ll review your listing and get back to you. Once approved, people can vote for it to earn a place among the 30 products on the board.</p>
            <button className="secondary-button" type="button" onClick={() => { setSubmitted(false); setStep(1); }}>Edit details</button>
          </div>
        ) : (
          <form ref={formRef} className="submission-form" id="submission-step-panel" role="tabpanel" aria-labelledby={`submission-tab-${step}`} onSubmit={handleSubmit}>
            {submissionError && <p className="submission-error" role="alert">{submissionError}</p>}
            {step === 1 && <div className="field-grid">
              <label className="form-field">Product name <span className="required">*</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. The Everyday Bottle" maxLength={48} required /><small>Keep it short and easy to remember.</small></label>
              <label className="form-field">Company name <span className="required">*</span><input value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Your brand" maxLength={36} required /><small>The brand people will see on your spot.</small></label>
              <label className="form-field">Contact email <span className="required">*</span><input value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} type="email" autoComplete="email" maxLength={254} placeholder="you@yourbrand.com" required /><small>We’ll use this to follow up about your listing.</small></label>
              <label className="form-field field-span">One-line description <span className="required">*</span><input value={tagline} onChange={(event) => setTagline(event.target.value)} placeholder="What makes it worth a closer look?" maxLength={72} required /><small>{tagline.length}/72 characters</small></label>
            </div>}

            {step === 2 && <div className="media-fields">
              <div className="field-grid">
                <label className="form-field">Website<input value={website} onChange={(event) => setWebsite(event.target.value)} type="url" placeholder="https://yourbrand.com" /><small>Where visitors can learn more.</small></label>
                <label className="form-field">Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option>Design & lifestyle</option><option>Food & drink</option><option>Technology</option><option>Health & wellness</option><option>Home & outdoors</option><option>Other</option></select><small>Choose the closest fit.</small></label>
                <label className="form-field field-span">About this product<textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} maxLength={240} placeholder="A little more context for curious visitors…" /><small>{description.length}/240 characters</small></label>
              </div>
              <label className="form-field">Brand logo <span className="optional-label">Optional</span>
                <span className="upload-control"><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0] ?? null; if (file && file.size > 5 * 1024 * 1024) { setUploadError('Choose a logo smaller than 5 MB.'); setLogo(null); setLogoUrl(''); return; } setUploadError(''); setLogo(file); setLogoUrl(file ? URL.createObjectURL(file) : ''); }} /><span className="upload-icon">↥</span><strong>{logo?.name ?? 'Choose a logo'}</strong><small>PNG, JPG or WebP · up to 5 MB</small></span>
              </label>
              <div className="form-field"><span>Product screenshots <span className="optional-label">3–5 required</span></span>
                <label className="upload-control upload-control--wide"><input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={handleScreenshotSelect} /><span className="upload-icon">＋</span><strong>{screenshots.length ? `${screenshots.length} of 3–5 images selected · add more` : 'Choose 3–5 screenshots'}</strong><small>PNG, JPG or WebP · up to 5 MB each</small></label>
              </div>
              {(logoUrl || screenshotUrls.length > 0) && <div className="upload-previews" aria-label="Selected image previews">
                {logoUrl && <figure><img src={logoUrl} alt="Brand logo preview" /><figcaption>Logo</figcaption></figure>}
                {screenshotUrls.map((url, index) => <figure key={`${url}-${index}`}><img src={url} alt={`Product screenshot ${index + 1} preview`} /><figcaption>Screen {index + 1}<button type="button" className="remove-upload" aria-label={`Remove screenshot ${index + 1}`} onClick={() => removeScreenshot(index)}>×</button></figcaption></figure>)}
              </div>}
              {uploadError && <p className="upload-error" role="alert">{uploadError}</p>}
            </div>}

            {step === 3 && <div className="submission-review">
              <div className="review-summary"><span>PRODUCT</span><strong>{name}</strong><p>{tagline}</p><small>{company} · {category} · {contactEmail}</small></div>
              <div className="review-summary"><span>MEDIA</span><strong>{logo ? 'Logo added' : 'No logo added'} · {screenshots.length} screenshot{screenshots.length === 1 ? '' : 's'}</strong><small>{website || 'No website added'}</small></div>
              <div className="review-summary"><span>BOARD PLACEMENT</span><strong>Earn your place through votes</strong><small>The 30 highest-voted products appear on the board, with larger blocks for higher ranks.</small></div>
            </div>}

            <div className="wizard-actions">
              {step > 1 && <button className="secondary-button" type="button" onClick={() => setStep(step - 1)}>← Back</button>}
              {step < 3 ? <button className="review-button" type="button" onClick={() => moveToStep(step + 1)}>Continue <span aria-hidden="true">→</span></button> : <button className="review-button" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Submitting…' : 'Submit for review'} <span aria-hidden="true">→</span></button>}
            </div>
          </form>
        )}
      </section>

      <aside className="submission-aside" aria-label="Live product preview">
        <div className="preview-heading"><div><p className="submission-eyebrow">LIVE PREVIEW</p><h2>Your board spot</h2></div><span className="preview-live-dot">Updates as you type</span></div>
        <article className="submission-preview">
          <div className="preview-topline">{logoUrl ? <img className="preview-logo-image" src={logoUrl} alt="" /> : <span className="preview-logo">{(company || name || 'B').trim().slice(0, 1).toUpperCase()}</span>}<span className="preview-category">{category}</span></div>
          <div className="preview-copy"><h3>{name || 'Your product name'}</h3><p>{company || 'Your brand'}</p><p className="preview-tagline">{tagline || 'Your one-line product description will appear here.'}</p></div>
          <div className="preview-bottom"><span>Votes</span><strong>0</strong></div>
        </article>
        {website && <p className="preview-url">↗ {website.replace(/^https?:\/\//, '')}</p>}
        {screenshotUrls.length > 0 && <div className="preview-screenshots" aria-label="Product screenshot previews">{screenshotUrls.map((url, index) => <img key={url} src={url} alt={`Product screenshot ${index + 1}`} />)}</div>}
        <div className="launch-note"><span aria-hidden="true">✳</span><div><strong>Built for the board</strong><p>Products are ranked by community votes. The top 30 appear, and the highest ranks receive larger blocks.</p></div></div>
      </aside>
    </div>
  );
}
