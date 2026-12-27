import pg from 'pg';
import { createDatabaseConnector } from '@aws-amplifygen3/db-js';

export const PRIVATE_SCHEMA = 'ic_private';
const settings = {
  max: 3,
  idleTimeoutMillis: 15000,
  connectionTimeoutMillis: 15000,
  maxLifetimeSeconds: 3000,
  // Both Better Auth and existing parameterized queries use unqualified table names.
  // Only our private schema and Postgres system objects are in the search path.
  onConnect: async client => {
    await client.query('SET search_path TO ic_private, pg_catalog');
    const result=await client.query('SELECT current_schema() AS schema');
    if(result.rows[0]?.schema!==PRIVATE_SCHEMA)throw new Error('Integrity private schema missing; deploy migrations first.');
  },
};
export function privatePgPool(config) {
  const pool = new pg.Pool({...config,...settings});
  pool.on('error', () => console.error('PostgreSQL idle connection closed.'));
  return pool;
}
export async function amplifyPool() {
  const connector = createDatabaseConnector();
  const config = await connector.pgConfig();
  const local = process.env.IC_MODE === 'local' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(process.env.APP_URL || '');
  if (!local && config.ssl?.rejectUnauthorized !== true)
    throw new Error('Amplify production PostgreSQL requires verified TLS.');
  return privatePgPool(config);
}
// CLI-only provisioning with a short-lived token. Never log or persist the URI.
export function amplifyCliPool(uri) {
  const u = new URL(uri);
  if (!['postgres:', 'postgresql:'].includes(u.protocol) || !u.hostname.endsWith('.db.amplify.app') || !u.username || !u.password || u.port && u.port !== '5432')
    throw new Error('Expected an Amplify backend PostgreSQL token URI.');
  return privatePgPool({
    host:u.hostname,port:5432,user:decodeURIComponent(u.username),
    password:decodeURIComponent(u.password),database:decodeURIComponent(u.pathname.slice(1)),
    ssl:{rejectUnauthorized:true},
  });
}
export function parameterized(statement, values) {
  const chunks=statement.split('?');
  if(chunks.length!==values.length+1)throw new Error('SQL parameter mismatch');
  return {text:chunks.map((chunk,i)=>i===0?chunk:'$'+i+chunk).join(''),values};
}
