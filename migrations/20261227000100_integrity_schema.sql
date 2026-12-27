-- Integrity V13 (Better Auth 1.7.30 + recruitment). No application tables are granted to Data API roles.
CREATE SCHEMA IF NOT EXISTS ic_private;
SET search_path TO ic_private, pg_catalog;
create table "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null, "role" text);

create table "session" ("id" text not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade);

create table "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null);

create table "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);

create table "rateLimit" ("id" text not null primary key, "key" text not null unique, "count" integer not null, "lastRequest" bigint not null);

create index "session_userId_idx" on "session" ("userId");

create index "account_userId_idx" on "account" ("userId");

create index "verification_identifier_idx" on "verification" ("identifier");

CREATE TABLE IF NOT EXISTS ic_upload_tickets (id TEXT PRIMARY KEY, actor TEXT NOT NULL, purpose TEXT NOT NULL, payload TEXT NOT NULL, expires_at TEXT NOT NULL, state TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ic_upload_expiry ON ic_upload_tickets(expires_at,state);
CREATE TABLE IF NOT EXISTS ic_page_metrics (day TEXT NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,path));
CREATE TABLE IF NOT EXISTS ic_monitor_samples (id TEXT PRIMARY KEY, checked_at TEXT NOT NULL, latency_ms INTEGER NOT NULL, status TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ic_site_state (id TEXT PRIMARY KEY, draft TEXT NOT NULL, published TEXT NOT NULL, draft_rev INTEGER NOT NULL, published_rev INTEGER NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ic_site_versions (id TEXT PRIMARY KEY, revision INTEGER NOT NULL UNIQUE, config TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ic_site_media (id TEXT PRIMARY KEY, name TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ic_records (id TEXT PRIMARY KEY, kind TEXT NOT NULL, owner_id TEXT, related_id TEXT, unique_key TEXT UNIQUE, title TEXT NOT NULL, status TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
CREATE INDEX IF NOT EXISTS ic_kind_status ON ic_records(kind,status,deleted_at);
CREATE UNIQUE INDEX IF NOT EXISTS ic_profile_owner ON ic_records(owner_id) WHERE kind='profile';
CREATE INDEX IF NOT EXISTS ic_owner_kind ON ic_records(owner_id,kind);
CREATE INDEX IF NOT EXISTS ic_related ON ic_records(related_id);
CREATE TABLE IF NOT EXISTS ic_audit (id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ic_rate_limits (bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL);

REVOKE ALL ON SCHEMA ic_private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA ic_private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA ic_private FROM PUBLIC, anon, authenticated;

-- Defense in depth: no anonymous/authenticated Data API policy exists for these tables.
ALTER TABLE ic_private."user" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."account" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."verification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."rateLimit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."ic_upload_tickets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."ic_page_metrics" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."ic_monitor_samples" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."ic_site_state" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."ic_site_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."ic_site_media" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."ic_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."ic_audit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE ic_private."ic_rate_limits" ENABLE ROW LEVEL SECURITY;
RESET search_path;
