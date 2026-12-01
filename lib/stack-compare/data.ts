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
    /** 300+ hands-on hours in 8-hour working days. */
    days: 38,
    sessions: 234,
    commits: 1167,
    span: "Jan 19 → Dec 1, 2026",
    activeDays: 101,
    note: "Product development: discovery, redesigns, real users, debugging",
  },
  ionic: {
    /** Wall clock from the first commit to the RN-parity work, ~15 h so far: shown as "about a day". */
    hours: 15,
    /** 8-hour working days, for a like-for-like unit with RN (15 h / 8). */
    days: 2,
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
  rn: { screens: 61, linesK: 230 },
  ionic: { screens: 64, linesK: 40.5 },
} as const;

/** Where the Ionic hours went, in order (from its commit log). */
export const ionicPhases = [
  { label: "Spec + contract", detail: "BRD, TRD, OpenAPI from the RN product" },
  { label: "64 screens", detail: "ported in parallel by AI agents against the spec" },
  { label: "Spring Boot API", detail: "25 operations, 243 tests" },
  { label: "Auth + data", detail: "sign-up, tokens, one shared store" },
  { label: "E2EE sync", detail: "sealed ops, signed, merged by HLC" },
  { label: "RN parity", detail: "same guest login and demo household" },
] as const;

export type LoopRow = {
  readonly label: string;
  readonly rn: number;
  readonly ionic: number;
  /** "s" seconds, "kB" kilobytes, "kloc" thousands of lines, "n" a plain count */
  readonly unit: "s" | "kB" | "kloc" | "n";
  readonly detail: string;
};

/**
 * Measured side by side. Build and type-check times scale with code size, so each of those rows says how they compare
 * per 10k lines: the raw gap is mostly the RN code base being 5.7x larger, not the stack. Native iOS is left out: the
 * RN app does not build from an empty DerivedData on this machine.
 */
export const loop: readonly LoopRow[] = [
  { label: "App code, lines", rn: 230, ionic: 40.5, unit: "kloc", detail: "TypeScript lines outside tests" },
  { label: "Production dependencies", rn: 99, ionic: 17, unit: "n", detail: "declared in package.json" },
  { label: "First download (gzip)", rn: 2462, ionic: 420, unit: "kB", detail: "JavaScript before first paint · Angular splits by route, the RN web build ships one entry bundle" },
  { label: "Type-check the app", rn: 12.3, ionic: 2.0, unit: "s", detail: "tsc --noEmit · median of 3 · per 10k lines the same (0.53 vs 0.49 s): the gap is code size" },
  { label: "Production web build", rn: 20.9, ionic: 7.9, unit: "s", detail: "expo export vs ng build · median of 3 · per 10k lines RN is faster (0.91 vs 1.95 s)" },
  { label: "Android debug build", rn: 358, ionic: 13.6, unit: "s", detail: "gradle assembleDebug from clean · median of 3 · RN compiles native C++ modules, Capacitor packages a WebView" },
];

export const carried = ["Product spec", "Data shapes", "Demo household", "Design tokens", "Screen flows"] as const;
export const rewritten = ["UI layer", "Backend (Spring Boot)", "Crypto (WebCrypto)", "Sync protocol", "Tests"] as const;

export const scopeCaveat =
  "Both are the Budget app now (React Native 61 screens / 230k lines, Ionic 64 pages / 40k lines), but not identical: RN also ships AI insights, receipt scanning, imports, widgets and a watch app, and has far more unit tests (4,315 vs 93). Build times scale with code size, so each one is also given per 10k lines.";

export const LINKS = {
  caseStudy: "/work/ionic-vs-react-native/",
  ionic: "https://symply-budget-ionic.pages.dev/auth/login?portfolioDemo=1",
  rn: "https://symply-budget-web-portfolio.pages.dev/?portfolioDemo=1",
} as const;
