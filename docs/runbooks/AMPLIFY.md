# Integrity Consultancy V13 – AWS Amplify Gen 3
## Scope and gates
The original design, Website Studio, jobs, admin and existing local SQLite/Neon providers remain. This patch adds AWS Gen 3 managed PostgreSQL (not legacy Amplify Hosting, not Gen 2 and not a separately provisioned RDS instance). It is a staging candidate: do not redirect the purchased domain or accept real resumes until all live checks pass.

- One app, two environments: preview and production. Each uses its own managed database branch.
- Default plan: Basic; switch OFF optional overages. Limits still apply; when hosting or backend compute is exhausted the resource can pause. Other AWS services and external services can have separate costs. Review real usage before accepting traffic.
- Hosted production: two distinct HTTPS domains on the SAME production environment. Public site and admin routes are selected by exact incoming Host, not arbitrary forwarded host; verify this behavior through the real Amplify edge.
- AWS manages PostgreSQL credentials; the official db-js SDK renews tokens. Keep the existing application Better Auth flow and users, not Amplify native signup. An npm override aligns the SDK's pinned vulnerable Better Auth dependency with the site's tested 1.7.30; revisit when AWS releases an updated SDK.
- The SQL migrations create the private ic_private schema and restrict Data API roles. Only category/subject reference records are seeded; no test jobs, personal data or default admin credentials.
- Private resumes/videos/media currently use R2, not database blobs. Malware scanning and SMTP are additional required production dependencies. S3 migration is a separate possible task, not part of this patch.
- This creates a fresh managed backend: a local SQLite snapshot is not automatically imported. Do not overwrite or delete an existing database. Plan explicit migration if actual data or published CMS edits must move.

## Step 04A – local patch
1. Preserve the original Git main branch, existing .env.local, private SQLite and documents. Verify git status is clean; branch aws-amplify-v13. Copy patch files without mirroring/deleting other files.
2. Run npm ci, npm run lint, npm test, npm run typecheck, npm run build, npm audit --omit=dev. Check git status; commit only source files and push the new private branch. Never commit .env files, tokens, credentials, .private, .next, .amplify or candidate data.
3. Keep the local .env.local unchanged. It still uses SQLite for local tests. A different, private .env.aws.local is used only for future admin provisioning. No AWS resource is created by local patch installation.

## Step 04B – AWS setup (complete interactively after 04A)
Install/update AWS CLI v2 from the official AWS site. Check aws --version and aws amplifygen3 help. Sign in using a permitted IAM identity; do not share secrets or AWS login details. Confirm the new Gen 3 console, the Basic plan and region, and optional overages OFF. Do not create a separate RDS or a third environment. Do not run a command that rewrites our configuration without reviewing the diff. Connect the private repository/new branch or deploy from the approved source directory using the Gen 3 workflow. Prefer team-restricted preview; verify access before uploading anything. Keep the supplied amplify.jsonc and migrations folder under version control. If AWS assigns a different app name, use that exact value in later commands.

## Step 04C – configure and verify preview
Use AWS console/CLI environment-scoped variables and secret manager. Do not copy .env.local or expose secrets in NEXT_PUBLIC_*.
- IC_MODE=production; IC_DB_PROVIDER=amplify
- IC_DEPLOYMENT=combined; IC_STAGING_ONLY=true (restricted preview only; synthetic data only)
- APP_URL and NEXT_PUBLIC_PUBLIC_URL = the exact assigned HTTPS preview URL, without trailing slash.
- AUTH_SECRET = unique strong value, generated safely outside Git (at least 32 characters).
- NEXT_PUBLIC_IC_LIVE_POLL_MIN=60 (build-time; reduces live feed polling traffic).
- REQUIRE_EMAIL_VERIFICATION=false only for synthetic bootstrap before email integration.
- Supply private storage/scanner/email settings using .env.example and R2_SETUP.md. Verify real connections before production; no candidate files in preview until these are secured.
Deploy to preview and check migration status and runtime variables. AWS injects branch ARN and PostgreSQL relay settings; do not add a permanent DATABASE_URL or copy a token into env vars. Verify /api/health, public views, DB permissions (anon/authenticated must not access ic_private), and actual SDK credential renewal. Use test records only.

After preview migrations succeed, create .env.aws.local locally with IC_DB_PROVIDER=amplify, IC_MODE=production, APP_URL set to the exact preview URL, AUTH_SECRET matching preview, REQUIRE_EMAIL_VERIFICATION=false. Run from a private terminal:
  npm run aws:admin -- --app integrity-consultancy --env preview
Use the exact app name if different. The script requests the short-lived connection token in memory; it prompts for confirmation and new administrator credentials. Do not send its secrets or output containing personal info. Verify login, permissions and create/publish a test vacancy. Test fresh page and live polling, employer/faculty access, draft/Studio publishing, consent, private resume and demo uploads/revocation, password reset, admin route access and HTTP headers. Test the maximum accepted document/video sizes against actual hosting memory, timeout and file-scan limits. Test backups and restore in isolation.

## Step 05 – production only after staging acceptance
Deploy the reviewed commit to production. Use independent production secrets and native branch, not the preview database. Configure IC_DEPLOYMENT=hosted, IC_STAGING_ONLY=false, APP_URL=https://YOUR-PURCHASED-DOMAIN, ADMIN_APP_URL=https://admin.YOUR-PURCHASED-DOMAIN, NEXT_PUBLIC_PUBLIC_URL=public origin, IC_DB_PROVIDER=amplify, IC_MODE=production. Configure private storage/scanner/email and run production checks; enable email verification after actual SMTP/recovery tests. Provision production admin through the CLI with --env production, explicit confirmation and a fresh private provisioning file. Review CMS content, institution marks/claims, contact and social links; import only consented data as needed.

Map both exact custom domains to the same production environment. Follow AWS-provided DNS verification and certificate records at the existing registrar. Preserve unrelated MX/TXT mail records; no domain repurchase, no nameserver change unless explicitly required and reviewed. Verify end-to-end DNS and certificates, public /admin routes rejected, admin URL redirects appropriately, spoofed Host rejected, sessions isolated, and same vacancies visible in both portals. Keep the prior site/DNS rollback plan; do not open intake before gates pass. Monitor compute, DB storage, backups, logs, transfers and actual costs; leave paid overages disabled.

## Official references
- https://aws.amazon.com/amplify/pricing/
- https://docs.aws.amazon.com/amplify/latest/userguide/getting-started-next.html
- https://docs.aws.amazon.com/amplify/latest/userguide/build-settings-configuration.html
- https://docs.aws.amazon.com/cli/latest/reference/amplifygen3/
- https://docs.aws.amazon.com/cli/latest/reference/amplifygen3/db/token.html
