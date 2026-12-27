import { currentUser } from '@/lib/auth.mjs';
import { getRecord, audit } from '@/lib/records.mjs';
import { readResume } from '@/lib/storage.mjs';
export async function GET(req, { params }) {
  try {
    const user = await currentUser(req.headers);
    const { id } = await params;
    const row = await getRecord(id);
    if (!user || row?.kind !== 'resume' || (user.role !== 'admin' && row.owner_id !== user.id))
      return new Response('Not found', { status: 404 });
    const bytes = await readResume(row.data);
    const pdf = row.data.ext === 'pdf';
    const inline = pdf && new URL(req.url).searchParams.get('preview') === '1';
    await audit(user.id, inline ? 'preview:resume' : 'download:resume', id);
    const stream = new ReadableStream({start(controller){controller.enqueue(new Uint8Array(bytes));controller.close();}});
    return new Response(stream, {
      headers: {
        'Content-Type': pdf ? 'application/pdf' : 'application/octet-stream',
        'Content-Disposition':
          (inline ? 'inline' : 'attachment') +
          "; filename*=UTF-8''" +
          encodeURIComponent(row.data.filename),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch {
    return new Response('Document unavailable', { status: 503 });
  }
}
