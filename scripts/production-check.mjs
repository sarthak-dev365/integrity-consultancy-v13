const required = [
  'APP_URL',
  'AUTH_SECRET',
  'DATABASE_URL',
  'DATABASE_URL_UNPOOLED',
  'STORAGE_PROVIDER',
  'R2_ACCOUNT_ID',
  'R2_BUCKET',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'MALWARE_SCAN_URL',
  'MALWARE_SCAN_TOKEN',
  'SMTP_URL',
  'EMAIL_FROM',
];
const missing = required.filter((k) => !process.env[k]);
if (process.env.IC_MODE === 'local') missing.push('IC_MODE (set to production)');
if (process.env.APP_URL && !process.env.APP_URL.startsWith('https://'))
  missing.push('APP_URL (HTTPS required)');
if ((process.env.AUTH_SECRET || '').length < 32) missing.push('AUTH_SECRET (32+ characters)');
if (process.env.STORAGE_PROVIDER !== 'r2')
  missing.push('STORAGE_PROVIDER (r2 required)');
if (missing.length) {
  console.error('Missing/invalid production configuration:', [...new Set(missing)].join(', '));
  process.exitCode = 1;
} else
  console.log(
    'Required variable names are configured. This does NOT verify live connections, folder permissions or production security.',
  );
