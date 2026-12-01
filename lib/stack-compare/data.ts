/**
 * React Native vs Ionic: the numbers behind the homepage section and /work/ionic-vs-react-native/.
 * Measured 2026-12-01 on one MacBook (Apple silicon), same commands, median of 3 sequential runs, cold where stated.
 *
 * Effort is normalised the same way for both repositories: commits closer than 90 minutes form one work session,
 * and each session gets 30 minutes of lead-in before its first commit (scripts/… in the case study explains it).
 * React Native counts only monorepo commits that touch Budget files (Jan 19 → Sep 15, before the app was split
 * out) plus the standalone repository after the split. The Ionic figure is the full wall-clock span from its first
 * commit, an upper bound: its commits are sparse, and the same estimator would put it near 4 hours.
 */

export const effort = {
  rn: {
    hours: 430,
    /** The same estimator with a 60–180 min session gap and 15–45 min lead-in: 305–592 h. */
    hoursRange: [300, 600],
    sessions: 234,
    commits: 1167,
    span: "Jan 19 → Dec 1, 2026",
    activeDays: 101,
    note: "Product development: discovery, redesigns, real users, debugging",
  },
  ionic: {
    hours: 12.5,
    commits: 29,
    span: "Nov 30, 18:20 → Dec 1, 06:51",
    note: "A copy of a working product: spec, data shapes, design tokens and demo data already decided",
    /** Human wall-clock hours. The screen port ran as parallel AI agents, so machine-hours were higher. */
    aiAssisted: true,
  },
} as const;

/**
 * What each check had to process, so raw times can be read per unit of code. TypeScript/TSX lines outside tests
 * (RN: src + app + packages, every brand; Ionic: src/app). Counted with `wc -l`.
 */
export const scope = {
  rn: { screens: 189, linesK: 548 },
  ionic: { screens: 64, linesK: 40.5 },
} as const;

/** Where the Ionic hours went, in order (from its commit log). */
export const ionicPhases = [
  { label: "Spec + contract", detail: "BRD, TRD, OpenAPI from the RN product" },
  { label: "64 screens", detail: "ported in parallel by AI agents against the spec" },
  { label: "Spring Boot API", detail: "25 operations, 243 tests" },
  { label: "Auth + data", detail: "sign-up, tokens, one shared store" },
  { label: "E2EE sync", detail: "sealed ops, signed, merged by HLC" },
  { label: "RN parity", detail: "same guest, same data, same login" },
] as const;

export type LoopRow = {
  readonly label: string;
  readonly rn: number;
  readonly ionic: number;
  /** "s" seconds, "kB" kilobytes */
  readonly unit: "s" | "kB";
  readonly detail: string;
};

/** The debugging loop: how long each check takes before you know whether a change worked. */
export const loop: readonly LoopRow[] = [
  { label: "Type-check the app", rn: 43.4, ionic: 2.5, unit: "s", detail: "tsc --noEmit, whole project · median of 3" },
  { label: "Unit tests, Budget scope", rn: 0, ionic: 1.2, unit: "s", detail: "same features only · RN re-measuring after its Budget-only cleanup" },
  { label: "Production web build", rn: 99.9, ionic: 10.0, unit: "s", detail: "expo export vs ng build · Ionic median of 3" },
  { label: "iOS debug build, cold", rn: 0, ionic: 15.4, unit: "s", detail: "xcodebuild, simulator, empty DerivedData · Ionic median of 3" },
  { label: "Android debug build", rn: 766.4, ionic: 17.3, unit: "s", detail: "gradle clean assembleDebug, no build cache · Ionic median of 3, RN 1 run" },
  { label: "First download (gzip)", rn: 3755, ionic: 420, unit: "kB", detail: "JavaScript the web app loads before it can paint" },
];

export const carried = ["Product spec", "Data shapes", "Demo household", "Design tokens", "Screen flows"] as const;
export const rewritten = ["UI layer", "Backend (Spring Boot)", "Crypto (WebCrypto)", "Sync protocol", "Tests"] as const;

export const scopeCaveat =
  "Not a like-for-like race: React Native is the full multi-brand product (189 screens, widgets, a watch app, 17k tests); the Ionic build is the Budget slice (64 screens). Smaller code is part of why its loops are faster.";

export const LINKS = {
  caseStudy: "/work/ionic-vs-react-native/",
  ionic: "https://symply-budget-ionic.pages.dev/auth/login?portfolioDemo=1",
  rn: "https://symply-budget-web-portfolio.pages.dev/?portfolioDemo=1",
} as const;
