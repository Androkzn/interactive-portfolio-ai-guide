/**
 * Specification-driven React Native to Ionic migration: evidence behind the homepage and case study.
 * Development effort and milestones recorded on 2026-12-01.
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
    /** Rounded wall clock from the first commit to the measured implementation milestone. */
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

/** Where the Ionic hours went, in order (from its commit log). */
export const ionicPhases = [
  { label: "Spec + contract", detail: "BRD, TRD, OpenAPI from the RN product" },
  { label: "Client features", detail: "implemented in parallel by AI agents against the specification" },
  { label: "Spring Boot API", detail: "contract-driven API, 188 tests" },
  { label: "Auth + data", detail: "sign-up, tokens, one shared store" },
  { label: "E2EE sync", detail: "sealed ops, signed, merged by HLC" },
  { label: "Shared demo", detail: "same guest login and demo household for comparing the two builds" },
] as const;

export const carried = ["37 requirements", "29 acceptance cases", "Data contracts", "Security invariants", "User journeys"] as const;
export const rewritten = ["UI layer", "Backend (Spring Boot)", "Crypto (WebCrypto)", "Sync protocol", "Stack-specific tests"] as const;

export const LINKS = {
  caseStudy: "/work/ionic-vs-react-native/",
  ionic: "https://symply-budget-ionic.pages.dev/auth/login?portfolioDemo=1",
  rn: "https://symply-budget-web-portfolio.pages.dev/?portfolioDemo=1",
} as const;
