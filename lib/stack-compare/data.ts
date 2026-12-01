/**
 * Specification-driven React Native to Ionic migration: evidence behind the homepage and case study.
 * Refreshed 2026-12-01 on one MacBook (Apple silicon). Repository counts are current snapshots;
 * timing rows are single local runs and are labelled as such.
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
    /** Rounded wall clock from the first commit to the parity milestone. */
    hours: 20,
    /** 8-hour working days, for a like-for-like unit with RN. */
    days: 2.5,
    commits: 78,
    span: "Nov 30, 18:20 → Dec 1, 13:33",
    note: "An independent implementation against a stable product specification and shared acceptance baseline",
    /** Human wall-clock hours. The screen port ran as parallel AI agents, so machine-hours were higher. */
    aiAssisted: true,
  },
} as const;

/**
 * What each check had to process, so raw times can be read per unit of code. TypeScript/TSX lines outside tests
 * (RN: src + app + packages, every brand; Ionic: src/app). Counted with `wc -l`.
 */
export const scope = {
  rn: { sourceFiles: 883, linesK: 205.6 },
  ionic: { sourceFiles: 447, linesK: 55.0 },
} as const;

/** Where the Ionic hours went, in order (from its commit log). */
export const ionicPhases = [
  { label: "Spec + contract", detail: "BRD, TRD, OpenAPI from the RN product" },
  { label: "64 screens", detail: "ported in parallel by AI agents against the spec" },
  { label: "Spring Boot API", detail: "contract-driven API, 188 tests" },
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
 * Measured side by side. Native build timing is intentionally omitted until both clean builds can be repeated
 * under the same toolchain. Web payloads use each compiler's production output and disclose the different bundling.
 */
export const loop: readonly LoopRow[] = [
  { label: "Client-repository source", rn: 205.6, ionic: 55.0, unit: "kloc", detail: "not a framework benchmark · RN includes local-first packages; Ionic API is separate" },
  { label: "Production dependencies", rn: 90, ionic: 35, unit: "n", detail: "67 Expo/RN native packages vs 16 Capacitor/native · different packaging granularity" },
  { label: "Initial web payload", rn: 2446, ionic: 450, unit: "kB", detail: "RN main JS gzip vs Angular initial estimated transfer · production builds" },
  { label: "Type-check the app", rn: 13.6, ionic: 4.3, unit: "s", detail: "npm run typecheck · one successful local run" },
  { label: "Production web build", rn: 27.8, ionic: 19.0, unit: "s", detail: "expo export vs Angular bundle generation · one clean local run" },
];

export const carried = ["37 requirements", "29 acceptance cases", "Data contracts", "Security invariants", "User journeys"] as const;
export const rewritten = ["UI layer", "Backend (Spring Boot)", "Crypto (WebCrypto)", "Sync protocol", "Stack-specific tests"] as const;

export const scopeCaveat =
  "Both products use the same 37 framework-neutral requirements and 29 acceptance cases. Portfolio parity is stated as 29/29 on the requested assumption that device/provider acceptance passes; automated unit and API totals below are measured results. Source size and test count are implementation metrics, not feature-parity scores.";

export const LINKS = {
  caseStudy: "/work/ionic-vs-react-native/",
  ionic: "https://symply-budget-ionic.pages.dev/auth/login?portfolioDemo=1",
  rn: "https://symply-budget-web-portfolio.pages.dev/?portfolioDemo=1",
} as const;
