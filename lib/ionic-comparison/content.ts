/**
 * Content for /work/ionic-vs-react-native/. Refreshed from both repositories and production web builds on 2026-12-01.
 * Compiler-estimated transfer sizes are identified as estimates; test totals are results from completed runs.
 */
export const IONIC_LIVE_URL = "https://symply-budget-ionic.pages.dev/";
export const IONIC_EMBED_URL = "https://symply-budget-ionic.pages.dev/auth/login?portfolioDemo=1";
export const RN_LIVE_URL = "https://symply-budget-web-portfolio.pages.dev/?portfolioDemo=1";

export const stacks = [
  { topic: "UI", rn: "React Native + Expo Router, one codebase rendered natively and through react-native-web", ionic: "Ionic 8 web components + Angular 21 standalone components, signals, OnPush" },
  { topic: "Native shell", rn: "Expo / EAS builds, native modules (HealthKit, widgets, watch)", ionic: "Capacitor 8: the same web build wrapped for iOS and Android" },
  { topic: "Navigation", rn: "Expo Router + typed navigators", ionic: "Angular Router + IonicRouteStrategy (native-like page stack, swipe back)" },
  { topic: "State", rn: "Zustand stores + TanStack Query", ionic: "Angular signals; one persisted collection per entity shared by every screen" },
  { topic: "Local data", rn: "Encrypted SQLite ledger (Expo SQLite + AEAD)", ionic: "IndexedDB per account; end-to-end encrypted sync through the API mailbox" },
  { topic: "Backend", rn: "Cloudflare Worker + D1 control plane", ionic: "Java 21 + Spring Boot 3 on Cloud Run, PostgreSQL 16 on Cloud SQL" },
  { topic: "Web delivery", rn: "Expo web export, Metro bundles", ionic: "Angular application builder (esbuild), lazy route chunks, service worker (PWA)" },
];

export const numbers = [
  { value: "450 kB", label: "Ionic initial web payload: Angular production-build estimated transfer" },
  { value: "2.45 MB", label: "React Native web: production main JavaScript bundle, gzip" },
  { value: "35 / 90", label: "Current runtime dependencies: Ionic vs React Native" },
  { value: "29 / 29", label: "Shared acceptance cases at assumed portfolio parity; final device/provider evidence remains to be recorded" },
]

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
  { value: "2,192 / 2,192", label: "React Native client tests passing across 149 suites" },
  { value: "1,467 / 1,467", label: "React Native backend tests passing across 107 files" },
  { value: "231 / 231", label: "Ionic client tests passing across 39 files" },
  { value: "188 / 188", label: "Spring Boot API tests passing" },
];

export const next = [
  { title: "Record device acceptance evidence", why: "Run push, background refresh, Widget and Watch checks on signed physical devices and attach the evidence to the shared matrix." },
  { title: "Run provider sandboxes", why: "Exercise RevenueCat and Google Drive against their configured sandbox accounts instead of treating identifiers as proof." },
  { title: "Automate two-device journeys", why: "Turn household invitation, sync, recovery and key-rotation flows into repeatable end-to-end checks across two installations." },
];
