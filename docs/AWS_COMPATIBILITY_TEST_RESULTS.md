# AWS Gen 3 compatibility patch – verification, 27 December 2026

## Passed locally
- Clean npm ci (Node 24; npm may emit informational install-script and ESLint support warnings). The dependency lock resolves from the public npm registry.
- ESLint, TypeScript route generation/typecheck.
- 49/49 Node unit tests (original 44 plus 5 new AWS tests). These include the mocked IAM-signed token request, token refresh and TLS configuration, private schema migration checks, parameter binding, and host isolation/preview guard.
- Disposable PGlite PostgreSQL-compatible engine through PostgreSQL wire protocol: actual migration SQL and reference seed, denied anon/authenticated access to private schema, Better Auth signup/sign-in/admin role, job draft/publication and live revision, Studio published state.
- Fresh disposable SQLite integration smoke with 11 PASS groups: public routes and health; Studio drafts/media/revisions/PWA; live jobs, publication and confidential employer protection; faculty/profile and resume privacy; V13 job clone/control guide; applications/ATS/forms/CSV; matching/import/employer/metrics; private document library; consent/sharing/private demo video; joining availability/consultation.
- Next.js production compile with the official @aws-amplifygen3/adapter-nextjs 1.1.1 packager generated the compute and middleware bundles and deployment manifest in .amplify.
- npm audit --omit=dev: 0 known vulnerabilities at test time. The AWS SDK 1.0.0 transitively pinned Better Auth 1.7.7, which npm flagged; the package override aligns it to 1.7.30 used by the application. Local clean install, mocked signed-token tests, real local PostgreSQL integration and packaging passed with the override. This is not a vendor-certified integration; recheck compatibility and update when AWS ships a corrected dependency.

## Not yet tested in AWS
No cloud app, IAM identity, billable resource, DNS record or custom domain was changed or provisioned. No actual cloud credential, data, or local secrets are included. This patch has not validated AWS-side migration ownership/role behavior, real IAM token minting/relay TLS, environment and host propagation through hosted middleware, email, access control, runtime compute limits, R2/scan, real data migration, business usage limits, or custom domain HTTPS. Use a restricted preview deployment, verify those gates, then proceed with production. A passing local audit does not guarantee security.

The original code remains usable on local SQLite or Neon and its design/CMS content/assets have not been replaced. This patch does not migrate actual local user data or documents. Keep backups. See docs/runbooks/AMPLIFY.md.
