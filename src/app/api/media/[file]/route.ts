import { getActiveProductMedia } from '@/lib/server/media-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const mediaTypes: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const bytes = await getActiveProductMedia(file);
  if (!bytes) return new Response('Not found', { status: 404 });
  const extension = file.split('.').at(-1) || '';
  return new Response(new Uint8Array(bytes), {
    headers: {
      'content-type': mediaTypes[extension] || 'application/octet-stream',
      'cache-control': 'public, max-age=300, stale-while-revalidate=3600',
      'x-content-type-options': 'nosniff',
    },
  });
}
