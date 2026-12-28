import {currentUser} from '@/lib/auth.mjs';
import {query,isLocal} from '@/lib/db.mjs';
import {assertOrigin,clean,validateResume,checksum} from '@/lib/security.mjs';
import {createRecord,updateRecord,listRecords,getRecord,profileFor,audit,rateLimit} from '@/lib/records.mjs';
import {storeResume,removeResume,scan} from '@/lib/storage.mjs';
import {signObject,fetchObject,deleteObject,isObjectProvider,validateObjectConfiguration,readBounded} from '@/lib/object-storage.mjs';
import {searchableText} from '@/lib/document-text.mjs';
import {randomUUID} from 'node:crypto';
import {queueMode,assertUploadScanner,checkQueueCapacity,enqueue,listQueue} from '@/lib/scan-queue.mjs';
export const runtime='nodejs';
export const maxDuration=60;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const MiB=1024*1024;
const limitFor=u=>u.role==='admin'?25*MiB:10*MiB;
const textFields=raw=>({candidate:clean(raw.candidate,180),tags:clean(raw.tags,500),searchText:clean(raw.searchText,12000),source:'legacy-import'});
async function target(u,raw){
 if(u.role==='faculty'){const p=await profileFor(u.id);if(!p)throw Error('Complete your profile first.');return {purpose:'faculty',profile:p};}
 if(u.role!=='admin')throw Object.assign(Error('Not authorized'),{status:403});
 if(raw.consent!==true)throw Error('Confirm permitted recruitment use.');
 if(raw.profileId){const p=await getRecord(clean(raw.profileId));if(p?.kind!=='profile')throw Error('Faculty ID not found.');return {purpose:'linked',profile:p};}
 return {purpose:'archive',profile:null};
}
async function commit(u,raw,meta){
 const {purpose,profile}=await target(u,raw);
 const previous=profile?(await listRecords({kind:'resume',related:profile.id,limit:1})).rows[0]:null;
 if(previous&&purpose==='linked')throw Error('Faculty already has a resume. No document overwritten.');
 if(purpose==='archive'){
  return createRecord('resume',{data:{...meta,...textFields(raw),searchText:clean(raw.searchText,12000)||meta.searchText||'',consentAt:new Date().toISOString()},title:meta.filename,unique:'archive-hash:'+meta.sha256,status:'active'},u.id);
 }
 if(previous){await updateRecord(previous.id,{title:meta.filename,data:meta,status:'active'},u.id);await removeResume(previous.data).catch(()=>audit(u.id,'storage-cleanup-pending',previous.id));return {id:previous.id};}
 return createRecord('resume',{data:meta,title:meta.filename,owner:profile.owner_id,related:profile.id,unique:'resume:'+(profile.owner_id||profile.id),status:'active'},u.id);
}
export async function POST(req){
 let staged=null,meta=null;
 try{
  assertOrigin(req);const u=await currentUser(req.headers);
  if(!u||!['admin','faculty'].includes(u.role))return json({error:'Sign in with an authorized account.'},401);
  const op=new URL(req.url).searchParams.get('action');
  await rateLimit((op==='status'?'v13-document-status:':'v6-document:')+u.id,op==='status'?12:u.role==='admin'?200:30);
  if(op==='status')return json({rows:await listQueue(u,u.role==='admin'?['archive','linked']:['faculty'])});
  if(op==='local'){
   if(!isLocal()||process.env.STORAGE_PROVIDER!=='local-dev')return json({error:'Use private cloud upload.'},400);
   if(Number(req.headers.get('content-length')||0)>limitFor(u)+65536)return json({error:'Upload exceeds file limit.'},413);
   const f=await req.formData(),file=f.get('file'),raw={profileId:f.get('profileId'),candidate:f.get('candidate'),tags:f.get('tags'),searchText:f.get('searchText'),consent:f.get('consent')==='true'};
   await target(u,raw);if(!(file instanceof File)||file.size>limitFor(u))throw Error('Choose a file within the permitted size.');
   meta=await storeResume(file,limitFor(u));const row=await commit(u,raw,meta);meta=null;return json({id:row.id});
  }
  const raw=await req.json();
  if(op==='edit'){
   if(u.role!=='admin')return json({error:'Administrator access required.'},403);
   const r=await getRecord(clean(raw.id));if(r?.kind!=='resume')throw Error('Document not found.');
   await updateRecord(r.id,{data:{...r.data,...textFields(raw),source:r.data.source||'profile-upload'}},u.id);return json({ok:true});
  }
  if(op==='link'){
   if(u.role!=='admin')return json({error:'Administrator access required.'},403);
   const r=await getRecord(clean(raw.id)),t=await target(u,raw);
   if(r?.kind!=='resume'||r.related_id||t.purpose!=='linked')throw Error('Choose an unlinked resume and a faculty ID.');
   if((await listRecords({kind:'resume',related:t.profile.id,limit:1})).rows.length)throw Error('Faculty already has a resume.');
   // This explicitly grants the linked faculty ownership once the authorized admin confirms.
   const linked=await query("UPDATE ic_records SET owner_id=?,related_id=?,unique_key=?,updated_at=? WHERE id=? AND related_id IS NULL AND deleted_at IS NULL RETURNING id",[t.profile.owner_id,t.profile.id,'resume:'+(t.profile.owner_id||t.profile.id),new Date().toISOString(),r.id]);
   if(!linked.length)throw Error('Already linked.');await audit(u.id,'link:resume',r.id);return json({ok:true});
  }
  const provider=process.env.STORAGE_PROVIDER;
  if(!isObjectProvider(provider))throw Error('Private object upload is not configured.');
  validateObjectConfiguration(provider);
  if(op==='prepare')assertUploadScanner();
  if(op==='prepare'){
   await checkQueueCapacity(u);
   const t=await target(u,raw),size=Number(raw.size),name=clean(raw.name,180).replace(/[\\/]/g,'_'),type=String(raw.type||'application/octet-stream');
   if(!Number.isSafeInteger(size)||size<1||size>limitFor(u)||! /\.(pdf|docx|doc)$/i.test(name))throw Error('Invalid file type or size.');
   if(!['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/octet-stream'].includes(type))throw Error('Unsupported content type.');
   const id=randomUUID(),key='incoming/'+id,uid=t.profile?.id||null;
   const payload={provider,name,size,type,profileId:queueMode()?uid:u.role==='admin'?uid:null,consent:raw.consent===true,...textFields(raw)};
   const expires=new Date(Date.now()+15*60000).toISOString();
   await query('INSERT INTO ic_upload_tickets(id,actor,purpose,payload,expires_at,state) VALUES(?,?,?,?,?,?)',[id,u.id,t.purpose,JSON.stringify(payload),expires,'pending']);
   return json({id,url:signObject('PUT',key,{ttl:600,type,size}),type});
  }
  if(op==='complete'){
   const id=clean(raw.id);if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid upload ticket.');
   if(queueMode()){
    assertUploadScanner();
    return json(await enqueue(id,u,u.role==='admin'?['archive','linked']:['faculty'],async(p,ticket)=>{
      const t=await target(u,p);
      if(t.purpose!==ticket.purpose||(t.profile?.id||null)!==p.profileId||t.profile&&['inactive','deletion-requested'].includes(t.profile.status))throw Error('Upload target changed.');
    }),202);
   }
   const [ticket]=await query("UPDATE ic_upload_tickets SET state='processing' WHERE id=? AND actor=? AND purpose IN ('faculty','archive','linked') AND state='pending' AND expires_at>? RETURNING *",[id,u.id,new Date().toISOString()]);
   if(!ticket)throw Error('Upload session expired or already used.');
   const p=JSON.parse(ticket.payload);
   if((p.provider||'r2')!==provider){await query("UPDATE ic_upload_tickets SET state='failed' WHERE id=?",[id]);throw Error('Storage changed; start a new upload.');}
   staged='incoming/'+id;await target(u,p);
   const bytes=await readBounded(await fetchObject('GET',staged,{provider}),p.size);if(bytes.length!==p.size)throw Error('Uploaded size differs.');
   const ext=validateResume(p.name,bytes,p.type,limitFor(u)),scanStatus=await scan(bytes);
   const storageId='clean/'+randomUUID();
   // Clean copy has a new object key never exposed as an upload URL.
   await fetchObject('PUT',storageId,{body:bytes,type:ext==='pdf'?'application/pdf':'application/octet-stream',size:bytes.length});
   meta={storageId,provider,filename:p.name,ext,size:bytes.length,sha256:checksum(bytes),scanStatus,...await searchableText(bytes,ext)};
   const row=await commit(u,p,meta);meta=null;
   await query("UPDATE ic_upload_tickets SET state='complete' WHERE id=?",[id]);
   await deleteObject(staged).catch(()=>audit(u.id,'storage-cleanup-pending',id).catch(()=>{}));staged=null;return json({id:row.id});
  }
  return json({error:'Unknown operation'},404);
 }catch(e){if(meta)await removeResume(meta).catch(()=>{});if(staged){await deleteObject(staged).catch(()=>{});await query("UPDATE ic_upload_tickets SET state='failed' WHERE id=?",[staged.slice(9)]).catch(()=>{});}
  const msg=String(e.message||'Upload failed');return json({error:/unique|duplicate key/i.test(msg)?'Duplicate document or existing resume.':/sqlite|database|relation|connection/i.test(msg)?'Database operation could not be completed.':msg.slice(0,180)},e.status||400);}
}
