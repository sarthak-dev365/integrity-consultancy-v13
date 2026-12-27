// One Amplify app can map its public and admin custom domains to the same backend.
// Do not trust an arbitrary forwarded host or origin to select the admin portal.
export function originOf(value) {
  try {
    const u = new URL(value);
    if (u.username || u.password || u.pathname !== '/' || u.search || u.hash) return null;
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && ['localhost','127.0.0.1'].includes(u.hostname))) return null;
    return u.origin;
  } catch { return null; }
}
export function deploymentFor(headers, env = process.env) {
  const mode = env.IC_DEPLOYMENT || 'combined';
  if (env.IC_DB_PROVIDER === 'amplify' && env.IC_MODE === 'production' &&
      (!['hosted','combined','public','admin'].includes(mode) || (mode === 'combined' && env.IC_STAGING_ONLY !== 'true')))
    return { mode: 'blocked', origin: null };
  const publicOrigin = originOf(env.APP_URL);
  if (mode !== 'hosted') return { mode, origin: publicOrigin };
  const adminOrigin = originOf(env.ADMIN_APP_URL);
  if (!publicOrigin?.startsWith('https://') || !adminOrigin?.startsWith('https://') || publicOrigin === adminOrigin)
    return { mode: 'blocked', origin: null };
  const host = (headers?.get('host') || '').toLowerCase();
  if (host === new URL(publicOrigin).host) return { mode: 'public', origin: publicOrigin };
  if (host === new URL(adminOrigin).host) return { mode: 'admin', origin: adminOrigin };
  return { mode: 'blocked', origin: null };
}
