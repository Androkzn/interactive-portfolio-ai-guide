/**
 * Content for /work/ionic-vs-react-native/. Refreshed from both repositories and production web builds on 2026-12-01.
 * Compiler-estimated transfer sizes are identified as estimates; test totals are results from completed runs.
 */
export const IONIC_LIVE_URL = "https://symply-budget-ionic.pages.dev/";
export const IONIC_EMBED_URL = "https://symply-budget-ionic.pages.dev/auth/login?portfolioDemo=1";
export const RN_LIVE_URL = "https://symply-budget-web-portfolio.pages.dev/?portfolioDemo=1";

export const migration = [
  { topic: "Specify", responsibility: "Define business rules, failure cases and quality requirements", inPractice: "The same 37 requirements govern both apps, including offline use and what the backend can store." },
  { topic: "Design", responsibility: "Choose architecture for the target platform", inPractice: "Ionic and Angular handle the client, Capacitor handles native integrations, and Spring Boot exposes an API checked against OpenAPI." },
  { topic: "Implement", responsibility: "Give each agent a bounded task and a way to check it", inPractice: "Agents worked in parallel on the client and API against the product specification and technical contracts." },
  { topic: "Verify", responsibility: "Review against the expected behavior and the evidence each case requires", inPractice: "Both apps use the same 29 cases, from budget calculations to two-device sync and provider journeys." },
];

export const stacks = [
  { topic: "UI", rn: "React Native + Expo Router, one codebase rendered natively and through react-native-web", ionic: "Ionic 8 web components + Angular 21 standalone components, signals, OnPush" },
  { topic: "Native shell", rn: "Expo / EAS builds, native modules (HealthKit, widgets, watch)", ionic: "Capacitor 8: the same web build wrapped for iOS and Android" },
  { topic: "Navigation", rn: "Expo Router + typed navigators", ionic: "Angular Router + IonicRouteStrategy (native-like page stack, swipe back)" },
  { topic: "State", rn: "Zustand stores + TanStack Query", ionic: "Angular signals; one persisted collection per entity shared by every screen" },
  { topic: "Local data", rn: "Encrypted SQLite ledger (Expo SQLite + AEAD)", ionic: "IndexedDB per account; end-to-end encrypted sync through the API mailbox" },
  { topic: "Backend", rn: "Cloudflare Worker + D1 control plane", ionic: "Java 21 + Spring Boot 3 on Cloud Run, PostgreSQL 16 on Cloud SQL" },
  { topic: "Web delivery", rn: "Expo web export, Metro bundles", ionic: "Angular application builder (esbuild), lazy route chunks, service worker (PWA)" },
];

export const ionicAdditions = [
  {
    title: "Installable PWA",
    detail: "A standalone manifest and service worker cache the app shell for offline-capable web delivery.",
  },
  {
    title: "Web and native delivery",
    detail: "The web client is live. Capacitor packages the same codebase for iOS and Android.",
  },
  {
    title: "Contract-driven backend swap",
    detail: "The rebuild moved from Cloudflare Workers to Spring Boot while preserving the same product behavior and acceptance contract.",
  },
  {
    title: "Browser-level inspection",
    detail: "Agents inspect the UI, network, IndexedDB and service worker directly, shortening the developer feedback loop.",
  },
] as const;

export const numbers = [
  { value: "~20 hours", label: "Elapsed time from the first Ionic commit to the measured implementation milestone" },
  { value: "37 / 29", label: "Shared product requirements and acceptance cases, respectively" },
  { value: "2.45 MB", label: "React Native web: production main JavaScript bundle, gzip" },
];

/** Repository and contract snapshot at the measured Ionic milestone. */
export const productScale = [
  { value: "68", label: "Screen components reproduced in both the React Native and Ionic implementations" },
  { value: "~206k", label: "Lines in the original React Native client-source snapshot" },
  { value: "37", label: "Product requirements, each backed by explicit acceptance criteria" },
  { value: "25", label: "Contract-first operations exposed by the Spring Boot API" },
] as const;

export const systemBoundaryScale = [
  {
    value: "25",
    label: "Tables in the financial data model",
    detail: "A mature synchronized on-device ledger—not a generic transaction list or a small CRUD schema.",
  },
  {
    value: "16",
    label: "Persisted collections in the Ionic client",
    detail: "The Ionic implementation maps the same product behavior into 16 account-scoped collections in the browser’s IndexedDB vault.",
  },
  {
    value: "10",
    label: "PostgreSQL control-plane tables",
    detail: "Accounts, sessions, devices, households, invitations, key envelopes, encrypted operations and audit evidence.",
  },
  {
    value: "0",
    label: "Readable financial records on the server",
    detail: "Budget amounts, payees, notes and categories stay inside encrypted client data and sealed sync operations.",
  },
] as const;

export const financialStorageFlow = [
  {
    step: "01",
    title: "Device-local financial state",
    detail: "Spending, planning, transfers, savings, mortgages, pensions and the other product collections live on the device. The Ionic Web/PWA build persists them in the browser’s sb-vault IndexedDB database.",
  },
  {
    step: "02",
    title: "End-to-end encrypted sync",
    detail: "For a real account, local changes become signed record operations and are sealed with AES-256-GCM before they leave the client. The public guest household never syncs.",
  },
  {
    step: "03",
    title: "PostgreSQL control plane",
    detail: "Cloud SQL stores identity and sharing metadata plus the encrypted operation mailbox. It has no server-side table of readable expenses, budgets, payees, notes or categories.",
  },
] as const;

export const productComplexity = [
  {
    title: "Offline-first financial core",
    detail: "The device-local financial state remains usable after a restart without a network connection; later sync must preserve every financial invariant.",
  },
  {
    title: "Encrypted multi-device sync",
    detail: "Signed operations, hybrid logical clocks, deterministic conflict resolution and key envelopes make concurrent offline edits converge.",
  },
  {
    title: "Interdependent money domains",
    detail: "Planning, spending, transfers, savings, mortgages, pensions, wishes and claims share balances, categories, dates and currency rules.",
  },
  {
    title: "Identity, households and recovery",
    detail: "Sessions, device identity, invitations, membership, key rotation, encrypted backup and recovery form one end-to-end lifecycle.",
  },
  {
    title: "Native product surfaces",
    detail: "The source product spans iPhone, iPad and Android, with an Apple Watch app and an iOS home-screen widget.",
  },
  {
    title: "Device and provider integrations",
    detail: "Background work, push notifications, deep links, secure storage, haptics, camera and document imports extend the product beyond its screens.",
  },
] as const;

export const implementationNotes = [
  { title: "Source counts cover different layers", why: "The React Native client-source snapshot of about 205.6k lines includes local-first and control-plane code. Ionic's 55.0k lines cover its client. Its separate Java API adds about 8.3k production lines." },
  { title: "Dependencies reflect packaging", why: "Of React Native's 90 declared runtime dependencies, 42 are Expo modules and 25 are React Native native/community packages. Ionic declares 35, including 16 Capacitor/native packages. The ecosystems distribute capabilities across packages at different levels of granularity." },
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

export const acceptanceExamples = [
  {
    id: "AC-BUD-02",
    title: "Transfers preserve budget totals",
    expected: "Transfer $100 between accounts. Both balances change by $100 in opposite directions. Spending and income totals stay the same.",
    evidence: "Budget rule test and user journey",
  },
  {
    id: "AC-OFFLINE-01",
    title: "Budgeting survives an offline restart",
    expected: "Sign in, go offline and restart the app. Unlock it, add an expense and see the totals update while still offline.",
    evidence: "Native app journey",
  },
  {
    id: "AC-SYNC-01",
    title: "Concurrent edits converge",
    expected: "Make concurrent changes on two offline devices. After reconnecting, the resulting budget state must match exactly on both.",
    evidence: "Two-client integration test",
  },
  {
    id: "AC-AI-02",
    title: "AI imports require confirmation",
    expected: "Scan a receipt or import a document. The extracted data stays in a draft until confirmed. Canceling saves no changes.",
    evidence: "Integration test and user journey",
  },
  {
    id: "AC-ZK-01",
    title: "Sync protects private data",
    expected: "After sync, scan the server database and logs for readable amounts, payees, notes, categories, keys and recovery phrases. The scan must find none.",
    evidence: "Security integration test",
  },
  {
    id: "AC-WIDGET-01",
    title: "Widget and Watch stay current",
    expected: "Update the budget and verify that the widget and Apple Watch reflect the change. Switching household or currency must replace the old snapshot.",
    evidence: "Native integration test",
  },
];

export const automatedTestRuns = [
  {
    stack: "React Native",
    suites: [
      { passed: 2192, total: 2192, label: "React Native client tests across 149 suites" },
      { passed: 1467, total: 1467, label: "React Native backend tests across 107 files" },
    ],
  },
  {
    stack: "Ionic",
    suites: [
      { passed: 231, total: 231, label: "Ionic client tests across 39 files" },
      { passed: 188, total: 188, label: "Spring Boot API tests" },
    ],
  },
];

export const next = [
  { title: "Record device acceptance evidence", why: "Run push, background refresh, Widget and Watch checks on signed physical devices and attach the evidence to the shared matrix." },
  { title: "Run provider sandboxes", why: "Exercise RevenueCat and Google Drive against their configured sandbox accounts instead of treating identifiers as proof." },
  { title: "Automate two-device journeys", why: "Turn household invitation, sync, recovery and key-rotation flows into repeatable end-to-end checks across two installations." },
];
