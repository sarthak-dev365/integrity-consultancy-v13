import { seedReferenceCatalog } from './seed.mjs';
import { getAuth } from '../src/lib/auth.mjs';
import { getMigrations } from 'better-auth/db/migration';
import { getPool, initDomain, isLocal, isAmplify } from '../src/lib/db.mjs';
if (isAmplify()) throw new Error('Amplify schema uses migrations/ and Amplify deployment, not db:migrate.');
if (!isLocal() && process.env.DATABASE_URL_UNPOOLED)
  process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;
const auth = await getAuth();
const migration = await getMigrations(auth.options);
await migration.runMigrations();
await initDomain();
await seedReferenceCatalog();
console.log('Authentication and recruitment database initialized.');
const pool = await getPool();
if (!isLocal()) await pool.end();
else pool.close();
