import { createSubmission, reserveSubmissionRequest, SubmissionError, submissionLimits } from '@/lib/server/submission-service';
import { cookies } from 'next/headers';
import { accountIdForSession } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > submissionLimits.maxRequestBytes) {
    return Response.json({ error: 'Submission exceeds the 32 MB limit.' }, { status: 413 });
  }
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data')) {
    return Response.json({ error: 'Expected a multipart form submission.' }, { status: 415 });
  }

  try {
    const token = (await cookies()).get('bs_session')?.value;
    if (!token) return Response.json({ error: 'Sign in before submitting a product.' }, { status: 401 });
    const userId = await accountIdForSession(token);
    if (!userId) return Response.json({ error: 'Your session has expired. Sign in again.' }, { status: 401 });
    await reserveSubmissionRequest(request);
    if (!request.body) return Response.json({ error: 'Submission body is required.' }, { status: 400 });
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > submissionLimits.maxRequestBytes) {
        await reader.cancel();
        return Response.json({ error: 'Submission exceeds the 32 MB limit.' }, { status: 413 });
      }
      chunks.push(value);
    }
    const body = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
    const formRequest = new Request(request.url, { method: 'POST', headers: request.headers, body });
    const form = await formRequest.formData();
    const submission = await createSubmission(request, form, userId);
    return Response.json({ submission }, { status: 201, headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    if (error instanceof SubmissionError) return Response.json({ error: error.message }, { status: error.status, headers: { 'cache-control': 'no-store' } });
    console.error('Product submission failed', error);
    return Response.json({ error: 'We could not save the submission. Please try again.' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
