import { getAuth } from '@/lib/auth.mjs';
import {deploymentFor} from '@/lib/deployment.mjs';
export const runtime = 'nodejs';
export async function GET(request) {
  if(deploymentFor(request.headers).mode==='blocked')return Response.json({error:'Not found'},{status:404});
  return (await getAuth(request.headers)).handler(request);
}
export async function POST(request) {
  const {mode}=deploymentFor(request.headers);
  if(mode==='blocked')return Response.json({error:'Not found'},{status:404});
  if(mode==='admin'&&new URL(request.url).pathname.endsWith('/sign-up/email'))return Response.json({error:'Registration unavailable.'},{status:403});
  return (await getAuth(request.headers)).handler(request);
}
