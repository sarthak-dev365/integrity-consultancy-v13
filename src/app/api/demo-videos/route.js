import {currentUser} from '@/lib/auth.mjs';
import {isLocal,query} from '@/lib/db.mjs';
import {assertOrigin,clean} from '@/lib/security.mjs';
import {profileFor,listRecords,createRecord,getRecord,softDelete,rateLimit} from '@/lib/records.mjs';
import {MAX_VIDEO,storeVideo,deleteVideo} from '@/lib/video.mjs';
import {signR2,r2Fetch,readBounded} from '@/lib/r2.mjs';
import {randomUUID} from 'node:crypto';
export const runtime='nodejs';
export const maxDuration=120;
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
async function commit(u,p,name,bytes,type,title){
 if((await listRecords({kind:'demo-video',owner:u.id,limit:1})).total>=3)throw Error('Maximum three active demo lectures.');
 const meta=await storeVideo(name,bytes,type);
 try{return await createRecord('demo-video',{owner:u.id,related:p.id,data:meta,title:clean(title,150)||meta.filename,status:'active'},u.id);}
 catch(e){await deleteVideo(meta).catch(()=>{});throw e;}
}
export async function POST(req){
 let staged=null;
 try{
  assertOrigin(req);const u=await currentUser(req.headers);if(!u||!['faculty','admin'].includes(u.role))return reply({error:'Sign in required.'},401);
  await rateLimit('demo-v7:'+u.id,20);
  const action=new URL(req.url).searchParams.get('action');
  if(action==='remove'){
   const {id}=await req.json(),r=await getRecord(clean(id));
   if(r?.kind!=='demo-video'||(u.role!=='admin'&&r.owner_id!==u.id))return reply({error:'Not found.'},404);
   await softDelete(r.id,u.id);return reply({ok:true});
  }
  if(u.role!=='faculty')return reply({error:'Use your faculty account to upload.'},403);
  const p=await profileFor(u.id);if(!p||['inactive','deletion-requested'].includes(p.status))throw Error('Complete an active faculty profile.');
  if(action==='local'){
   if(!isLocal()||process.env.STORAGE_PROVIDER!=='local-dev')throw Error('Use cloud upload.');
   if(Number(req.headers.get('content-length')||0)>MAX_VIDEO+65536)return reply({error:'Video exceeds 50 MiB.'},413);
   const f=await req.formData(),file=f.get('file');
   if(!(file instanceof File)||file.size>MAX_VIDEO||f.get('consent')!=='true')throw Error('Choose a permitted video and confirm consent.');
   const r=await commit(u,p,file.name,Buffer.from(await file.arrayBuffer()),file.type,f.get('title'));return reply({id:r.id});
  }
  if(process.env.STORAGE_PROVIDER!=='r2')throw Error('Cloud video storage is not configured.');
  const raw=await req.json();
  if(action==='prepare'){
   const name=clean(raw.name,180).replace(/[\\/]/g,'_'),size=Number(raw.size),type=String(raw.type||'application/octet-stream');
   if(raw.consent!==true||!Number.isSafeInteger(size)||size<16||size>MAX_VIDEO||!/\.(mp4|webm)$/i.test(name)||!['video/mp4','video/webm','application/octet-stream'].includes(type))throw Error('Invalid video or missing consent.');
   if((await listRecords({kind:'demo-video',owner:u.id,limit:1})).total>=3)throw Error('Maximum three active demos.');
   const id=randomUUID();await query('INSERT INTO ic_upload_tickets(id,actor,purpose,payload,expires_at,state) VALUES(?,?,?,?,?,?)',[id,u.id,'demo-video',JSON.stringify({name,size,type,title:clean(raw.title,150)}),new Date(Date.now()+15*60000).toISOString(),'pending']);
   return reply({id,url:signR2('PUT','incoming/'+id,{ttl:900,type,size}),type});
  }
  if(action==='complete'){
   const id=clean(raw.id);
   if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid upload ticket.');
   const [t]=await query("UPDATE ic_upload_tickets SET state='processing' WHERE id=? AND actor=? AND purpose='demo-video' AND state='pending' AND expires_at>? RETURNING *",[id,u.id,new Date().toISOString()]);
   if(!t)throw Error('Expired or used ticket.');
   staged='incoming/'+id;const v=JSON.parse(t.payload),bytes=await readBounded(await r2Fetch('GET',staged),v.size);
   if(bytes.length!==v.size)throw Error('Upload size differs.');
   const row=await commit(u,p,v.name,bytes,v.type,v.title);
   await query("UPDATE ic_upload_tickets SET state='complete' WHERE id=?",[id]);await r2Fetch('DELETE',staged).catch(()=>{});staged=null;return reply({id:row.id});
  }
  return reply({error:'Unknown action'},404);
 }catch(e){if(staged){await r2Fetch('DELETE',staged).catch(()=>{});await query("UPDATE ic_upload_tickets SET state='failed' WHERE id=?",[staged.slice(9)]).catch(()=>{});}return reply({error:/database|SQLITE|duplicate/i.test(e.message)?'Database operation failed.':String(e.message).slice(0,180)},e.status||400);}
}
