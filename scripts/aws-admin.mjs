import { spawnSync } from 'node:child_process';
import { confirm } from '@inquirer/prompts';
import { amplifyCliPool } from '../src/lib/amplify-db.mjs';
import { installProvisioningPool } from '../src/lib/db.mjs';

// The AWS CLI holds the AWS identity. The short-lived database token stays in memory.
// Explicit environment and app are mandatory; production never inferred.
const args=process.argv.slice(2);
function arg(name){const i=args.indexOf(name);return i>=0?args[i+1]:null;}
const app=arg('--app'),env=arg('--env');
if(!app||!['preview','production'].includes(env)||!/^[a-zA-Z0-9-]+$/.test(app))
  throw new Error('Use --app <exact Amplify app name or ID> --env preview|production.');
if(process.env.IC_DB_PROVIDER!=='amplify')throw new Error('Set IC_DB_PROVIDER=amplify in your private provisioning file.');
if(process.env.REQUIRE_EMAIL_VERIFICATION==='true')throw new Error('Bootstrap with verification disabled in this private CLI process, then verify SMTP and enable verification on the deployed app.');
if(!(await confirm({message:'Create a new administrator ONLY in '+app+' / '+env+'?',default:false})))process.exit(0);
const cmd=process.platform==='win32'?'aws.exe':'aws';
const response=spawnSync(cmd,['amplifygen3','db','token','--app',app,'--env',env,'--query','uri','--output','text','--no-cli-pager'],{
 encoding:'utf8',timeout:60000,windowsHide:true,env:{...process.env,AWS_PAGER:'',AWS_CLI_AUTO_PROMPT:'off'}
});
if(response.error||response.status!==0)throw new Error('AWS CLI token request failed. Check AWS CLI sign-in, region, app, environment and IAM access; no token was printed.');
const pool=amplifyCliPool(response.stdout.trim());
installProvisioningPool(pool);
try{
 await pool.query('SELECT 1 FROM ic_records LIMIT 1');
 await pool.query('SELECT 1 FROM "user" LIMIT 1');
}catch{
 await pool.end();
 throw new Error('Amplify schema not initialized or connection failed. Check deployment/migration status before creating an admin.');
}
await import('./admin.mjs');
