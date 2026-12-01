/**
 * Content for /work/ionic-vs-react-native/. Every number below was measured on 2026-11-30 from the two repositories
 * and their production web builds; nothing is estimated. The two apps are NOT the same size: the React Native app
 * is the full multi-brand product, the Ionic build is a port of the Budget slice. The page says so next to the numbers.
 */
export const IONIC_LIVE_URL = "https://symply-budget-ionic.pages.dev/";
export const IONIC_EMBED_URL = "https://symply-budget-ionic.pages.dev/auth/login?portfolioDemo=1";
export const RN_LIVE_URL = "https://symply-budget-web-portfolio.pages.dev/?portfolioDemo=1";

export const stacks = [
  { topic: "UI", rn: "React Native + Expo Router, one codebase rendered natively and through react-native-web", ionic: "Ionic 8 web components + Angular 21 standalone components, signals, OnPush" },
  { topic: "Native shell", rn: "Expo / EAS builds, native modules (HealthKit, widgets, watch)", ionic: "Capacitor 8: the same web build wrapped for iOS and Android" },
  { topic: "Navigation", rn: "Expo Router + typed navigators", ionic: "Angular Router + IonicRouteStrategy (native-like page stack, swipe back)" },
  { topic: "State", rn: "Zustand stores + TanStack Query", ionic: "Angular signals; one persisted collection per entity shared by every screen" },
  { topic: "Local data", rn: "Encrypted SQLite ledger (Expo SQLite + AEAD)", ionic: "IndexedDB, per account; the op-log + HLC merge + WebCrypto layer is built and tested, sync is next" },
  { topic: "Backend", rn: "Cloudflare Worker + D1 control plane", ionic: "Java 21 + Spring Boot 3 on Cloud Run, PostgreSQL 16 on Cloud SQL" },
  { topic: "Web delivery", rn: "Expo web export, Metro bundles", ionic: "Angular application builder (esbuild), lazy route chunks, service worker (PWA)" },
];

export const numbers = [
  { value: "380 kB", label: "Ionic: initial download (gzip), 1.75 MB raw; every screen is a lazy chunk" },
  { value: "3.8 MB", label: "React Native web: its largest JS bundle alone (gzip)" },
  { value: "15 / 99", label: "Production dependencies: Ionic build vs the RN app" },
  { value: "353 / 827", label: "Packages installed in node_modules" },
  { value: "64", label: "Screens ported to Ionic so far (the RN product has 189 across brands)" },
  { value: "8 s", label: "Production web build of the Ionic app on an M-series Mac" },
];

export const security = [
  { area: "Passwords", choice: "Argon2id (m=19 MiB, t=2)", over: "bcrypt", why: "Memory-hard; 12–128 characters, breached-password list, never equal to the email." },
  { area: "Access token", choice: "ES256 JWT, 10 min, kid rotation", over: "HS256 shared secret", why: "Algorithm pinned; iss/aud/exp checked; every request also checks the session is still live, so sign-out is immediate." },
  { area: "Refresh token", choice: "Rotated on every use, stored as SHA-256", over: "Long-lived token", why: "Re-using an old token revokes the whole session family and is audited. The web client refreshes under a cross-tab Web Lock so two tabs never trip it." },
  { area: "Devices", choice: "P-256 key pair per browser (WebCrypto, non-extractable)", over: "Bearer token only", why: "Signing in again with the same keys re-identifies the device, which is what lets encrypted household keys be addressed to it." },
  { area: "Abuse", choice: "Per-IP and per-account rate limits", over: "Per-IP only", why: "Login 5/min, register 3/min, refresh 30/min; uniform failure message and a dummy hash so timing does not reveal accounts." },
  { area: "Data", choice: "Least-privilege DB roles, append-only audit", over: "One superuser", why: "The runtime role has no DDL; audit rows cannot be updated or deleted, enforced by grants and triggers." },
  { area: "Errors", choice: "RFC 9457 problem+json with stable codes", over: "Ad-hoc JSON", why: "The client maps codes to plain sentences; no stack traces or echoed input ever leave the server." },
];

export const deploy = [
  { path: "Cloudflare Pages", role: "Static Ionic build + a 20-line Pages Function proxying /v1 to the API (same origin, no CORS)" },
  { path: "Cloud Run", role: "Spring Boot container, scales to zero, dedicated service account" },
  { path: "Cloud SQL", role: "PostgreSQL 16 via the Cloud SQL connector; Flyway migrates as the owner role" },
  { path: "Secret Manager", role: "DB passwords, ES256 signing key, audit HMAC key — nothing in git" },
];

export const verified = [
  { value: "170 + 2", label: "API unit, architecture (ArchUnit) and contract-conformance tests passing (+2 skipped)" },
  { value: "71 / 73", label: "API integration tests on Testcontainers PostgreSQL; the two open items are listed below" },
  { value: "95 / 95", label: "Client domain + crypto tests (money, HLC, merge properties, envelopes, sealing)" },
  { value: "25", label: "Operations in the OpenAPI contract both sides are checked against" },
];

export const next = [
  { title: "End-to-end encrypted household sync", why: "The client already has the op log, HLC merge and WebCrypto sealing with tests; wiring them to the mailbox API makes two devices converge without the server reading a number." },
  { title: "PIN unlock and encrypted local vault", why: "The PBKDF2 vault key and escalating lockout are implemented in the crypto layer; the unlock screen is next." },
  { title: "Restore from the React Native backup", why: "The RN app writes Argon2id + AES-GCM backups; restoring one in the browser moves a real household across stacks." },
  { title: "Two integration-test fixes", why: "An audit test asserts the trigger message although the grant blocks the write first; concurrent mailbox pushes can return 500 under contention." },
];
