import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deploymentFor } from '../src/lib/deployment.mjs';
import { parameterized } from '../src/lib/amplify-db.mjs';
import { schema } from '../src/lib/db.mjs';
const env={IC_DEPLOYMENT:'hosted',APP_URL:'https://example.invalid',ADMIN_APP_URL:'https://admin.example.invalid'};
const hdr=(host,forwarded)=>new Headers({host,...(forwarded?{'x-forwarded-host':forwarded}:{})});
test('two verified domains share backend but route to distinct portals',()=>{
 assert.deepEqual(deploymentFor(hdr('example.invalid'),env),{mode:'public',origin:env.APP_URL});
 assert.deepEqual(deploymentFor(hdr('admin.example.invalid'),env),{mode:'admin',origin:env.ADMIN_APP_URL});
 assert.equal(deploymentFor(hdr('unknown.invalid','admin.example.invalid'),env).mode,'blocked');
 assert.equal(deploymentFor(hdr('example.invalid','admin.example.invalid'),env).mode,'public');
 assert.equal(deploymentFor(hdr('example.invalid'),{...env,ADMIN_APP_URL:env.APP_URL}).mode,'blocked');
 assert.equal(deploymentFor(hdr('admin.example.invalid'),{...env,ADMIN_APP_URL:'http://admin.example.invalid'}).mode,'blocked');
});
test('AWS query uses bound values, not string interpolation',()=>{
 const value="' OR TRUE; --";
 assert.deepEqual(parameterized('SELECT * FROM ic_records WHERE id=? AND status=?',[value,'active']),
 {text:'SELECT * FROM ic_records WHERE id=$1 AND status=$2',values:[value,'active']});
 assert.throws(()=>parameterized('SELECT ?',[1,2]),/parameter mismatch/);
});
test('AWS schema includes V13 domain, auth and Data API access denial',()=>{
 const sql=readFileSync(new URL('../migrations/20261227000100_integrity_schema.sql',import.meta.url),'utf8');
 for(const statement of schema)assert(sql.includes(statement+';'));
 for(const table of ['user','session','account','verification','rateLimit'])assert(sql.includes('create table "'+table+'"'));
 assert(sql.includes('REVOKE ALL ON SCHEMA ic_private FROM PUBLIC, anon, authenticated'));
 assert(sql.includes('ALTER TABLE ic_private."ic_records" ENABLE ROW LEVEL SECURITY'));
 const seed=readFileSync(new URL('../migrations/20261227000200_reference_catalog.sql',import.meta.url),'utf8');
 assert(seed.includes('catalog:category:'));
 assert(seed.includes('catalog:subject:'));
 assert(!seed.includes("'job'"));
});
test('Amplify production combined mode fails closed outside explicit preview',()=>{
 const hosted={IC_DB_PROVIDER:'amplify',IC_MODE:'production',APP_URL:'https://example.invalid'};
 assert.equal(deploymentFor(hdr('example.invalid'),hosted).mode,'blocked');
 assert.equal(deploymentFor(hdr('example.invalid'),{...hosted,IC_DEPLOYMENT:'combined',IC_STAGING_ONLY:'true'}).mode,'combined');
});
test('AWS connector signs a mocked token request and refreshes its verified-TLS config',async t=>{
 const {createDatabaseConnector}=await import('@aws-amplifygen3/db-js');
 const envs={AMPLIFY_BACKEND_BRANCH_ARN:'arn:aws:amplifygen3:us-east-1:123456789012:app/test/environment/preview/branch/test',
 AMPLIFY_DATABASE_HOST:'test.db.amplify.app',AMPLIFY_DATABASE_PORT:'5432',AMPLIFY_DATABASE_NAME:'postgres'};
 const names=[...Object.keys(envs),'AMPLIFY_BACKEND_URL','AMPLIFY_DATABASE_SIGNIN_RESOURCE','AMPLIFY_DATABASE_SIGNIN_ENDPOINT'];
 const old=Object.fromEntries(names.map(key=>[key,process.env[key]]));
 t.after(()=>{for(const key of names)if(old[key]===undefined)delete process.env[key];else process.env[key]=old[key];});
 for(const key of names)delete process.env[key];
 Object.assign(process.env,envs);
 let calls=0,now=Date.now();
 const db=createDatabaseConnector({now:()=>now,
 awsCredentialsProvider:async()=>({accessKeyId:'SYNTHETIC-TEST',secretAccessKey:'synthetic-test-secret'}),
 fetch:async (url,init)=>{
  assert.equal(new URL(url).origin,'https://us-east-1.oauth.signin.aws');
  assert.equal(init.method,'POST');
  assert(new Headers(init.headers).get('authorization')?.startsWith('AWS4-HMAC-SHA256'));
  calls++;
  return new Response(JSON.stringify({access_token:'synthetic-test-token-'+calls,expires_in:120}),{status:200,headers:{'content-type':'application/json'}});
 }});
 const config=await db.pgConfig();
 assert.equal(config.host,envs.AMPLIFY_DATABASE_HOST);
 assert.deepEqual(config.ssl,{rejectUnauthorized:true});
 assert.equal(await config.password(),'synthetic-test-token-1');
 now+=100000;
 assert.equal(await config.password(),'synthetic-test-token-2');
 assert.equal(calls,2);
});
