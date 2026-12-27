import { betterAuth } from 'better-auth';
import { getPool } from './db.mjs';
import nodemailer from 'nodemailer';
import { deploymentFor, originOf } from './deployment.mjs';

const instances = new Map();
export async function getAuth(headers = null) {
  const selected = headers ? deploymentFor(headers) : {origin:originOf(process.env.APP_URL)};
  const baseURL = selected.origin;
  if (!baseURL) throw new Error('Request host is not configured.');
  if (instances.has(baseURL)) return instances.get(baseURL);
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new Error('Set AUTH_SECRET (at least 32 characters) or run npm run setup.');
  if (!baseURL) throw new Error('APP_URL required');
  if (
    !baseURL.startsWith('https://') &&
    !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(baseURL)
  )
    throw new Error('HTTPS APP_URL required outside localhost.');
  const initializing = getPool().then(database => betterAuth({
    appName: 'Integrity Consultancy',
    baseURL,
    secret,
    database,
    emailVerification: {
      sendOnSignUp: process.env.REQUIRE_EMAIL_VERIFICATION==='true',
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({user,url})=>{if(!process.env.SMTP_URL||!process.env.EMAIL_FROM)throw Error('Transactional email is not configured');await nodemailer.createTransport(process.env.SMTP_URL).sendMail({from:process.env.EMAIL_FROM,to:user.email,subject:'Verify your Integrity Consultancy email',text:'Verify your email using this link: '+url});},
    },
    emailAndPassword: {
      requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION==='true',
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      autoSignIn: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        if (!process.env.SMTP_URL || !process.env.EMAIL_FROM)
          throw new Error('Transactional email is not configured');
        const mail = nodemailer.createTransport(process.env.SMTP_URL);
        await mail.sendMail({
          from: process.env.EMAIL_FROM,
          to: user.email,
          subject: 'Reset your Integrity Consultancy password',
          text: `Reset your password using this link: ${url}\nIf you did not request this, ignore this email.`,
        });
      },
    },
    user: {
      additionalFields: {
        role: { type: 'string', required: false, defaultValue: 'faculty', input: false },
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    rateLimit: { enabled: true, window: 60, max: 30, storage: 'database' },
    advanced: { useSecureCookies: baseURL.startsWith('https://') },
  })).catch(error => { instances.delete(baseURL); throw error; });
  instances.set(baseURL, initializing);
  return initializing;
}
export async function currentUser(headers) {
  const {mode}=deploymentFor(headers);
  if(mode==='blocked')return null;
  const session = await (await getAuth(headers)).api.getSession({ headers });
  const user=session?.user||null;
  if(user&&mode==='public'&&user.role==='admin')return null;
  if(user&&mode==='admin'&&user.role!=='admin')return null;
  return user;
}
