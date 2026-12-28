import { currentUser } from '@/lib/auth.mjs';
import { getRecord, audit } from '@/lib/records.mjs';
import { readResume } from '@/lib/storage.mjs';
import { signedCleanB2Get,fetchObject,readBounded,validB2Version } from '@/lib/object-storage.mjs';
import { checksum } from '@/lib/security.mjs';
export async function GET(req, { params }) {
  try {
    const user = await currentUser(req.headers);
    const { id } = await params;
    const row = await getRecord(id);
    if (!user || row?.kind !== 'resume' || (user.role !== 'admin' && row.owner_id !== user.id))
      return new Response('Not found', { status: 404 });
    const pdf = row.data.ext === 'pdf';
    const inline = pdf && new URL(req.url).searchParams.get('preview') === '1';
    if(row.data.provider==='b2'&&process.env.MALWARE_SCAN_MODE==='local-queue'){
      // Worker verifies an immutable B2 version before activation. Legacy records
      // without a version are checked before issuing a pinned signed URL.
      const m=row.data;
      if(m.scanStatus!=='clean'||!m.storageId?.startsWith('clean/')||!Number.isSafeInteger(m.size)||m.size<1||m.size>25*1024*1024||!/^[a-f0-9]{64}$/.test(m.sha256||''))throw Error('Document not cleared.');
      let version=m.b2Version;
      if(!validB2Version(version)){
        const response=await fetchObject('GET',m.storageId,{provider:'b2'});
        version=response.headers.get('x-amz-version-id');
        const bytes=await readBounded(response,m.size);
        if(!validB2Version(version)||bytes.length!==m.size||checksum(bytes)!==m.sha256)throw Error('Document integrity verification failed.');
      }
      await audit(user.id,inline?'preview:resume':'download:resume',id);
      return new Response(null,{status:302,headers:{Location:signedCleanB2Get(m.storageId,version,{type:inline?'application/pdf':'application/octet-stream'}),'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
    }
    const bytes = await readResume(row.data);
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
