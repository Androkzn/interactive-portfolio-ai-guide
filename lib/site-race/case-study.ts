// The lab page's story: one site, three builds, one race.
//
//   Lane A  the Astro site as first shipped (never tuned)
//   Lane B  the same Astro site after the performance case study below
//   Lane C  the Next.js rebuild, which must be no slower than B
//
// Every lab figure is copied from the site's own repos (read-only sources, not shipped): a PageSpeed
// report, a perf-report run, a commit message or a config file. Each one names where it came from in
// `source`, so a number on the page can be checked against the file it was read from. Do not add a
// figure that is not in SOURCES; live race numbers come in through PairResult instead.

/** The files and commits the numbers were read from (paths are in the site's repo unless noted). */
export const SOURCES = {
  psiBaseline: {
    label: "PageSpeed baseline",
    detail: "content/reports/pagespeed/2026-11-27-baseline.md · Lighthouse 13.6.0 on pagespeed.web.dev, emulated Moto G Power, slow 4G · build 186226d",
  },
  psiBreakdown: {
    label: "PageSpeed baseline, LCP breakdown",
    detail: "content/reports/pagespeed/2026-11-27-baseline.md, “LCP breakdown (home, mobile)” (added in 8575b02) · the report's LCP-breakdown insight, from the trace of the actual page load",
  },
  psiRound1: {
    label: "PageSpeed, round 1",
    detail: "content/reports/pagespeed/2026-11-27-after-optimization.md · same setup as the baseline · build de014dc",
  },
  psiRound2: {
    label: "Lighthouse, round 2",
    detail: "content/reports/pagespeed/2026-11-27-after-optimization.md, “Round 2” · Lighthouse 13.6.0 run locally against the live site with PageSpeed's mobile preset · build c0f4a79",
  },
  perfBefore: {
    label: "perf-report, before",
    detail: "content/reports/performance/2026-11-27_0948/metrics.json · scripts/perf-report.mjs, mobile 4× CPU + slow 4G · build a5a0025",
  },
  perfAfter: {
    label: "perf-report, after round 1",
    detail: "content/reports/performance/2026-11-27_1030/metrics.json and history.json · same script and profile · build de014dc",
  },
  renderFiles: {
    label: "Render files",
    detail: "public/images/models/*.png, file sizes on disk (1,209,265 to 1,952,263 bytes)",
  },
  headers: {
    label: "public/_headers",
    detail: "the Cloudflare Pages header rules and their comments (/_astro/*, /fonts/*, /_img/*, /images/*)",
  },
  heroPaint: {
    label: "src/lib/afterHeroPaint.ts",
    detail: "the helper that waits for the browser's own largest-contentful-paint entry for the hero",
  },
  migrationTools: {
    label: "Migration tools",
    detail: "scripts/migration/ in the Next.js repo: astro-to-tsx.mjs, compare-dist.py, compare-screens.mjs, behaviour-check.mjs",
  },
  c961b1e6: { label: "Commit 961b1e6 (Next.js repo)", detail: "Next.js port: same pages, markup, scoped styles and client behaviour, verified against the Astro build with the tools in scripts/migration/" },
  c9388f3c: { label: "Commit 9388f3c", detail: "Home: defer and compress the system-control scene layers" },
  ce01c96a: { label: "Commit e01c96a", detail: "Hero: deferred slides and system-scene rasters wait for the hero paint" },
  c5d3420a: { label: "Commit 5d3420a", detail: "Home: hydrate the system card after the hero has painted" },
  cb287244: { label: "Commit b287244", detail: "afterHeroPaint: key on the hero's own LCP entry" },
  c16bfd95: { label: "Commit 16bfd95", detail: "Home: mount the structure card's pump drawing on the client" },
  c2d9b6d8: { label: "Commit 2d9b6d8", detail: "Images: serve content-hashed twins under /_img/ with immutable caching" },
  c427c238: { label: "Commit 427c238", detail: "Cache headers: 30 days + SWR for optimized model renditions and home AVIFs" },
  ca014e73: { label: "Commit a014e73", detail: "Cache headers: longer browser caching for brand, favicon, licenses and PDFs" },
  ccca31ed: { label: "Commit cca31ed", detail: "Images: AVIF/WebP variants of the model renders" },
  c56426ae: { label: "Commit 56426ae", detail: "Model renders: responsive <picture> with per-slot sizes" },
  c5b2f912: { label: "Commit 5b2f912", detail: "Home hero: AVIF candidates and sizes that match the real layout" },
  c0596fd1: { label: "Commit 0596fd1", detail: "Inline page CSS so first paint needs no stylesheet round trip" },
  cffd0aaf: { label: "Commit ffd0aaf", detail: "Per-page CSS, compositor-only wordmark/model-name motion, Roboto fallback" },
  ccff1e4c: { label: "Commit cff1e4c", detail: "Home: three lazily hydrated cards, no framer-motion" },
  c2410981: { label: "Commit 2410981", detail: "About page: history scenes as static SVG + CSS, no React" },
  cefd6ae6: { label: "Commit efd6ae6", detail: "Bold-capable Inter fallback: headings keep their weight and width before Inter loads" },
  c2d5cb26: { label: "Commit 2d5cb26", detail: "Header symbol breathes with a compositor-only opacity cross-fade" },
  ne437cba: { label: "Commit e437cba (Next.js repo)", detail: "perf(lcp): request the Next.js chunks once the hero has painted, not loaded · home trace: image loaded at 47 ms, chunks requested at 71 ms, LCP paint 135 ms" },
  n1f938ce: { label: "Commit 1f938ce (Next.js repo)", detail: "perf(css): inline each page's CSS in the head · Lighthouse mobile, median of 3, before → after" },
  n3c08c42: { label: "Commit 3c08c42 (Next.js repo)", detail: "perf(lcp): campus gallery photos start after the hero has painted · /about/ Lighthouse mobile, median of 3" },
  n5482852: { label: "Commit 5482852 (Next.js repo)", detail: "perf(images): banner photos on the Astro AVIF ladders, preloaded outside the RSC payload" },
  n6a30645: { label: "Commit 6a30645 (Next.js repo)", detail: "perf(images): drawing sheets as Astro's AVIF/WebP pictures with its sizes" },
  n4594167: { label: "Commit 4594167 (Next.js repo)", detail: "perf(load): request the Next chunks after the window load event, not only the hero paint · emulated race profile (slow 4G, 4× CPU), medians of 3" },
  n5dd82ad: { label: "Commit 5dd82ad (Next.js repo)", detail: "perf(nav): no cold route prefetch on touch or tap focus · emulated race profile, /pumps/ → model page" },
} as const;

export type SourceId = keyof typeof SOURCES;

/** A number on the page and the file or commit it was read from. */
export type Figure = { value: string; label: string; source: SourceId };

// ── Headline: readable in ten seconds ──

export const HEADLINE = {
  /** The one line under the page title. */
  line: [
    { value: "16.1 s / 2.1 s", label: "baseline / final · Lighthouse-estimated mobile LCP", source: "psiRound2" },
    { value: "71 / 99", label: "baseline / final · Lighthouse mobile score", source: "psiRound2" },
  ] satisfies Figure[],
  sub: "First, diagnose and optimize the original Astro product (A → B). Then rebuild the same product in Next.js without regressing against the optimized benchmark (B → C).",
} as const;

// ── The three lanes ──

export type LaneKey = "a" | "b" | "c";

export const LANES: { key: LaneKey; letter: string; name: string; build: string; role: string; body: string }[] = [
  {
    key: "a", letter: "A", name: "Original", build: "Astro",
    role: "Baseline",
    body: "Before performance work.",
  },
  {
    key: "b", letter: "B", name: "Optimized", build: "Astro",
    role: "Performance gate",
    body: "The benchmark C had to meet.",
  },
  {
    key: "c", letter: "C", name: "Next.js", build: "16",
    role: "Verified rebuild",
    body: "Same pages and behavior.",
  },
];

// ── Case study: A → B ──

export const CONTEXT =
  "This concrete-pump product site rendered to static HTML and used JavaScript only for a few interactive islands. In the baseline PageSpeed run it scored 71, with a Lighthouse-estimated mobile LCP of 16.1 seconds.";

/** How I worked before changing anything. */
export const DIAGNOSIS: { title: string; body: string }[] = [
  {
    title: "Measure with two tools",
    body: "PageSpeed supplied the baseline and round-1 scores; my perf-report script and browser traces covered seven pages under controlled throttling. Round 2 used Lighthouse 13.6 locally with the same mobile preset, so the final value is labelled separately rather than presented as the same execution environment.",
  },
  {
    title: "Name the LCP element",
    body: "Find what the largest paint actually is on each page before guessing: the hero photo on the home page, a full-size PNG product render on a model page.",
  },
  {
    title: "Split LCP into phases",
    body: "Time to first byte, load delay, load time, render delay. Each phase has different causes, so the phase that holds the time decides where to look.",
  },
  {
    title: "Prove the cause, then fix",
    body: "Block the suspect in a trace and re-measure. Then one change per branch, measured before and after with the same tools.",
  },
];

/** The centrepiece: the home hero's render delay. */
export const RENDER_DELAY = {
  title: "The photo had arrived. It was not painted.",
  hints: {
    intro: "PageSpeed's opportunities for the home page, before any fix:",
    items: [
      { value: "463 KiB", label: "Improve image delivery (estimate)", source: "psiBaseline" },
      { value: "2,231 KiB", label: "Use efficient cache lifetimes (estimate)", source: "psiBaseline" },
      { value: "300 ms", label: "Render-blocking requests (estimate)", source: "psiBaseline" },
      { value: "0 ms", label: "Total blocking time: long JavaScript tasks were not the bottleneck", source: "psiBaseline" },
    ] satisfies Figure[],
    outro: "All real, all worth fixing, and none of them explains the LCP. The answer was in the LCP breakdown: the hero's bytes were in after about 350 ms, and the photo was painted about 2 seconds later.",
  },
  /**
   * The baseline home page's LCP split into phases, ms, from PageSpeed's LCP-breakdown insight. These
   * come from the trace of the real page load inside the PageSpeed run; the 16.1 s LCP is Lighthouse's
   * simulated slow-4G estimate built from that trace, so the two do not add up and are not meant to.
   */
  phases: {
    mobile: [
      { key: "ttfb", label: "Time to first byte", ms: 20 },
      { key: "loadDelay", label: "Resource load delay", ms: 240 },
      { key: "loadDuration", label: "Resource load duration", ms: 90 },
      { key: "renderDelay", label: "Element render delay", ms: 2050 },
    ],
    desktop: { ttfb: 10, loadDelay: 160, loadDuration: 80, renderDelay: 130 },
    source: "psiBreakdown" as SourceId,
    note: "Phases from the trace of the real page load inside the PageSpeed run. The 16.1 s LCP is Lighthouse's simulated slow-4G estimate, so the phases do not add up to it. The same breakdown on desktop: 10, 160, 80 and 130 ms.",
  },
  /** Desktop trace of the same page, ms from navigation start. */
  trace: {
    loaded: 51,
    painted: 673,
    paintedWithoutLayers: 155,
    source: "c9388f3c" as SourceId,
  },
  cause:
    "Render delay with the bytes already in means the browser was busy with something else. The home page has a decorative control-panel illustration further down. Its five raster layers, about 5 MB of lossless WebP and PNG, were server-rendered as <image> elements inside the SVG, so the HTML parser started fetching them at once. On a phone they took the bandwidth, and their decoding kept the raster threads busy while the hero waited to be painted.",
  proof: "To prove it rather than assume it, I recorded a desktop trace and then blocked only those layer requests. Nothing else changed, and the hero painted at 155 ms instead of 673 ms.",
  fix: [
    "The layers are requested only after the hero has painted and the illustration is within 600 px of the viewport.",
    "Delivery copies became lossy WebP at q82, about 40–60 KB each; the PNG masters stay in the repo.",
  ],
  result: [
    { value: "5.0 → 0.24 MB", label: "the five layers", source: "c9388f3c" },
    { value: "673 → 155 ms", label: "hero paint, desktop trace", source: "c9388f3c" },
    { value: "16.1 → 3.2 s", label: "home LCP, PageSpeed mobile, with round 1's other fixes", source: "psiRound1" },
  ] satisfies Figure[],
  sources: ["psiBaseline", "psiBreakdown", "c9388f3c", "psiRound1"] as SourceId[],
};

/** Round 2: what was still in the LCP window after the first round. */
export const SECOND_ORDER = {
  title: "Still 3.2 s: what else was inside the LCP window",
  body: "After round 1 the home page was the only page still above the 2.5 s target. Requests that start before the hero paints can compete with it for bandwidth, decoding or main-thread time, so I traced which work was still inside the LCP window.",
  found: [
    {
      title: "A drawing nobody sees at load",
      body: "An engineering drawing of the pump, about 550 SVG elements and 300 KB of markup, shipped in the HTML although it stays invisible until its animation starts. It now mounts in the browser at that moment; every frame and the no-JavaScript view are pixel-identical.",
      figure: { value: "91 → 43 KB", label: "home HTML, brotli", source: "c16bfd95" },
    },
    {
      title: "React downloading with the hero",
      body: "The interactive card at the fold hydrated as soon as it was visible, which is immediately, so React (about 56 KB brotli) downloaded alongside the hero photo. It now starts after the hero has painted.",
      figure: { value: "~56 KB", label: "of React moved out of the LCP window", source: "c5d3420a" },
    },
    {
      title: "“After load” is not “after paint”",
      body: "Deferred work waited for the load event, which on a fast link fires before the hero is decoded and painted. A small helper now waits for the browser's own largest-contentful-paint entry for the hero, with decode plus two frames as the fallback.",
      figure: { value: "2.1 or 2.7 s → 2.11 s", label: "Lighthouse mobile LCP: it flipped between the two; now 6 of 6 runs", source: "cb287244" },
    },
  ] satisfies { title: string; body: string; figure: Figure }[],
  result: { value: "3.2 → 2.1 s", label: "home LCP, mobile, round 1 → round 2", source: "psiRound2" } satisfies Figure,
  sources: ["psiRound1", "psiRound2", "c16bfd95", "c5d3420a", "ce01c96a", "cb287244", "heroPaint"] as SourceId[],
};

/** Caching as an engineering problem. */
export const CACHING = {
  title: "Caching images for a year without serving a stale one",
  symptom: { value: "2,231 KiB", label: "PageSpeed's estimate for longer cache lifetimes on the home page; images were cached for a day", source: "psiBaseline" } satisfies Figure,
  points: [
    {
      title: "Why it was a day",
      body: "Images had stable file names. A long cache on a stable name serves the old file after it changes, so a short cache was the safe choice, and a visitor who came back a day later fetched or re-checked every image again.",
    },
    {
      title: "Names that change with the bytes",
      body: "After the build, every image gets a twin at /_img/…/<name>.<hash>.<ext>, named by a hash of its bytes, and every reference in HTML, XML, text and JSON is rewritten. Those URLs are cached for a year as immutable, like Astro's own /_astro/ bundles and the fonts. The build fails on any un-hashed reference, a missing image, or a hashed URL without a file.",
    },
    {
      title: "Rewrite before the bundles are named",
      body: "Image paths inside JavaScript bundles are rewritten during the build, before the bundles get their hashed names. Rewritten after, a bundle's content would change but not its name, and a browser holding the old bundle for a year would keep asking for an image URL the new deploy no longer has.",
    },
    {
      title: "A Cloudflare Pages detail",
      body: "When two _headers rules match one path, Pages joins their Cache-Control values with a comma. So /_img/ sits outside every other rule, and the narrower rules under /images/ first detach the inherited value with “! Cache-Control”.",
    },
  ],
  result: { value: "1 day → 1 year", label: "image cache lifetime, immutable", source: "headers" } satisfies Figure,
  note: "The effect is on return visits, which a single PageSpeed run does not measure. The race's return-visit step does.",
  sources: ["psiBaseline", "c2d9b6d8", "headers", "c427c238", "ca014e73"] as SourceId[],
};

/** Everything else, one line and one number each. */
export const ALSO_FIXED: { title: string; body: string; figure: Figure; sources: SourceId[] }[] = [
  {
    title: "Product renders as PNG",
    body: "Renders of 1.2–2.0 MB were the model page's LCP element. Now AVIF and WebP from 180 to 1774 px, with a sizes value per slot.",
    figure: { value: "7.7 → 2.2 s", label: "model page LCP, mobile", source: "psiRound2" },
    sources: ["renderFiles", "ccca31ed", "c56426ae"],
  },
  {
    title: "Hero sized for the wrong slot",
    body: "sizes said 100vw; from 800 px up the photo is about 64vw. Now the measured layout, with AVIF candidates.",
    figure: { value: "196 → 72 KB", label: "hero on a 1440 px desktop", source: "c5b2f912" },
    sources: ["c5b2f912"],
  },
  {
    title: "Render-blocking stylesheets",
    body: "Three stylesheets, each a round trip before first paint. Now inlined, and split so each page carries only its own rules.",
    figure: { value: "17.7 → 15.3 KB", label: "home inlined CSS, brotli, after the split", source: "cffd0aaf" },
    sources: ["psiBaseline", "c0596fd1", "cffd0aaf"],
  },
  {
    title: "Islands hydrated too early",
    body: "One eager island shipped framer-motion and three scenes, about 205 KB raw, before anything below the hero was visible; the about page used React only for three illustrations. Now three islands that hydrate near the viewport with the Web Animations API, and an about page with static SVG and CSS.",
    figure: { value: "97 → 16 KB", label: "about page JavaScript", source: "psiRound2" },
    sources: ["ccff1e4c", "c2410981", "psiRound2"],
  },
  {
    title: "Fallback fonts that re-wrap",
    body: "Headings showed in regular Arial until Inter arrived. Now bold-capable Arial and, on Android, Roboto faces scaled to Inter's measured widths; a lighter Inter subset.",
    figure: { value: "48.3 → 43.4 KB", label: "Inter subset", source: "cffd0aaf" },
    sources: ["cefd6ae6", "cffd0aaf"],
  },
  {
    title: "Animations that repaint",
    body: "The header logo and two text effects animated filter and background-position, repainting every frame. Now transform and opacity on the compositor, frames matching the old ones.",
    figure: { value: "repaint → compositor", label: "header logo matches the old frames within 4/255 per channel", source: "c2d5cb26" },
    sources: ["c2d5cb26", "cffd0aaf"],
  },
];

export type ResultRow = { page: string; score: [string, string]; lcp: [string, string]; fcp: [string, string]; speedIndex: [string, string] };

/** Mobile, before (PageSpeed baseline) → after (round 2). Pages without a baseline are left out. */
export const RESULT_TABLE: { rows: ResultRow[]; sources: SourceId[]; note: string } = {
  rows: [
    { page: "Home", score: ["71", "99"], lcp: ["16.1 s", "2.1 s"], fcp: ["2.0 s", "1.3 s"], speedIndex: ["4.6 s", "1.5 s"] },
    { page: "Model page", score: ["74", "98"], lcp: ["7.7 s", "2.2 s"], fcp: ["0.9 s", "1.2 s"], speedIndex: ["4.1 s", "1.3 s"] },
  ],
  sources: ["psiBaseline", "psiRound1", "psiRound2"],
  note: "The baseline came from PageSpeed; the final round ran Lighthouse 13.6.0 locally with the same mobile preset. These are recorded baseline and final results, not a same-session A/B run. On PageSpeed itself (round 1), the model page's FCP remained 0.9 s. Every other measured page was under 2.5 s LCP on mobile.",
};

// ── Migration: the bridge to the challenge ──

export const MIGRATION = {
  title: "Parity first. Performance second.",
  body: "Before Next.js could be compared on speed, it had to be the same site. I ported it page for page and checked parity with four tools; only then did performance work on the Next.js side start.",
  tools: [
    { name: "astro-to-tsx.mjs", what: "Codemod: each Astro component becomes a React Server Component, its scoped CSS exactly as Astro's compiler emits it, and its client script. Elements keep Astro's scoping attribute, so the cascade is unchanged." },
    { name: "compare-dist.py", what: "Both static builds, page by page, as normalized DOM. Only framework differences are ignored (scripts, styles, island wrappers, attribute order); every element, attribute and text must match." },
    { name: "compare-screens.mjs", what: "Full-page screenshots of both builds in Chrome at 390 and 1440 px, nine pages, pixel-diffed, plus console errors on each side." },
    { name: "behaviour-check.mjs", what: "The same user journey on a build: navigation without a reload, catalogue search and filters, model page, back button, contact. The output must be identical." },
  ],
  sources: ["migrationTools", "c961b1e6"] as SourceId[],
} as const;

// ── The challenge: C vs B ──

export const CHALLENGE = {
  lede: "Beating the untuned original would prove little. The rebuild had to preserve the same product, then meet the optimized Astro build on the published home/mobile performance gate.",
  rule: "For the published home/mobile profile, C must be faster than B or within the measured draw margin on every gate timing.",
  terms: [
    "The benchmark is B, not A. Beating the untuned original is not the challenge.",
    "Same content, page for page, in both languages. C may not drop a section or an image to get faster.",
    "From this point C receives performance work only: no new features or content.",
  ],
  noSlower: "The published gate covers home-page LCP, load, total blocking time, return-visit LCP and the tap to the product page. Bytes are reported as a trade-off, not scored as time. This build carried roughly 140 KB of framework startup chunks; on the measured home page C shipped 163 KB of JavaScript versus 107 KB for B.",
  /** The performance work on C. Same rules as B's: diagnose first, one change at a time. */
  work: {
    title: "Five things that made a faithful port slower",
    body: "The first faithful Next.js port was still slower than B to show the main photo on the home, catalogue, model and about pages. The main issue was not React execution itself; it was when framework and page resources were requested. Work starting before the main image painted competed for bandwidth and delayed that paint.",
    found: [
      {
        title: "The photo's load event is not its paint",
        body: "The port started the Next.js chunks when the hero image finished loading. The browser painted it 50–90 ms later, so roughly 140 KB of framework chunks began competing for the link inside the LCP window. The loader now waits for the browser's own LCP entry for the hero.",
        figure: { value: "47 → 71 → 135 ms", label: "hero bytes in, chunks requested, hero painted", source: "ne437cba" },
      },
      {
        title: "A lazy image 2,950 px down loads with the hero",
        body: "When the connection type is unknown, as in Lighthouse's headless Chrome, Chrome lazy-loads anything within 3,000 px. The campus gallery sat just inside that, so five photos (534 KB) raced the hero. The Spanish page, where they happened to start later, was the control.",
        figure: { value: "2.33 → 1.80 s", label: "/about/ LCP, mobile", source: "n3c08c42" },
      },
      {
        title: "A preload for a page nobody opened",
        body: "preload() called from a server component becomes a hint in the React payload, and the router replays it when it prefetches a link. The model page links to /contact/, so it downloaded the contact page's 50 KB photo and never showed it. The preload now comes from a client component.",
        figure: { value: "50 KB → 0", label: "contact photo fetched by the model page", source: "n5482852" },
      },
      {
        title: "The fix for the photo held the load event",
        body: "Once the chunks waited for the paint, the race still had Next.js finishing its load well after B. A script inserted before the load event holds it, so the page waited for 150 KB of framework while its images shared the link. The chunks now wait for the paint and the load event; a return visit with them cached skips the wait.",
        figure: { value: "1.99 → 1.02 s", label: "home page loaded, emulated race phone", source: "n4594167" },
      },
      {
        title: "A prefetch that cannot win a tap",
        body: "In this static export, a cold Next.js prefetch took three round trips. Started on touchstart, about 100 ms before the click, it never finished: the click fetched the page anyway and the prefetch downloaded beside it. A touch now warms only the model's photo.",
        figure: { value: "5 → 1", label: "requests per tap to a model page", source: "n5dd82ad" },
      },
    ],
    also: "Two plain ones: inline CSS, as on B (model page FCP 1.35 → 0.79 s), and B's image work carried over byte for byte (drawings on a phone 288 → 93 KB).",
    sources: ["ne437cba", "n3c08c42", "n5482852", "n4594167", "n5dd82ad", "n1f938ce", "n6a30645"] as SourceId[],
  },
} as const;

// ── Methodology, short ──

export const METHOD: string[] = [
  "Lab measurements: Lighthouse 13.6 with the mobile profile, and my own runs under slow 4G and 4× CPU slowdown. The race runs real Chrome on Cloudflare's Browser Rendering.",
  "Frozen snapshots with identical content, so a difference between lanes comes from the build, not from a content change.",
  "One change at a time, measured before and after with the same tool. Medians where repeated runs exist.",
  "Controlled lab evidence, not field data. These results do not predict every real device, network or future production change.",
];

// ── Live numbers from the race ──
// The race engine owns the medians and the draw rule; these shapes are how the story reads them.

export type PairMetric = {
  key: string;
  label: string;
  unit: "ms" | "KB";
  /** Median of the base lane (B for the challenge, A for the case study); null when not measured. */
  base: number | null;
  candidate: number | null;
  /** The lane hit the step's cap: its value is a lower bound. */
  baseAtLeast?: boolean;
  candidateAtLeast?: boolean;
  /** For the candidate, by the race's draw rule; null when the race has no verdict for it. */
  outcome: "better" | "draw" | "worse" | null;
};

export type PairResult = {
  base: LaneKey;
  candidate: LaneKey;
  page: string;
  profile: "mobile" | "desktop";
  races: number;
  metrics: PairMetric[];
};

export type ChallengeVerdict =
  | { state: "pending" }
  | { state: "ahead"; better: PairMetric[] }
  | { state: "level" }
  | { state: "behind"; worse: PairMetric[] };

/** The exact published gate. A partial result is evidence, but not a verdict. */
export const CHALLENGE_GATE_METRICS = ["lcp", "load", "tbt", "repeatLcp", "tap:hr40-5rz:content"] as const;

/**
 * C vs B on the published home/mobile gate: pending until every required timing has a verdict; any
 * slower timing means the challenge is not met. Bytes (unit "KB") never decide; see challengeCosts.
 */
export function challengeVerdict(result: PairResult | null | undefined): ChallengeVerdict {
  if (
    !result || result.races < 1 || result.base !== "b" || result.candidate !== "c"
    || result.page !== "home" || result.profile !== "mobile"
  ) return { state: "pending" };
  const byKey = new Map(result.metrics.map((metric) => [metric.key, metric]));
  const decided = CHALLENGE_GATE_METRICS.map((key) => byKey.get(key));
  if (decided.some((metric) => !metric || metric.unit !== "ms" || metric.outcome == null)) return { state: "pending" };
  const timings = decided as PairMetric[];
  const worse = timings.filter((m) => m.outcome === "worse");
  if (worse.length) return { state: "behind", worse };
  const better = timings.filter((m) => m.outcome === "better");
  return better.length ? { state: "ahead", better } : { state: "level" };
}

/** The byte metrics where C is heavier than B: shown with the verdict as its price, never as its outcome. */
export function challengeCosts(result: PairResult | null | undefined): PairMetric[] {
  return result && result.races > 0 ? result.metrics.filter((m) => m.unit === "KB" && m.outcome === "worse") : [];
}

/** "1.84 s", "620 ms", "1.2 MB", "457 KB"; a lane stopped at its cap reads "> …". */
export function formatMetric(value: number | null, unit: PairMetric["unit"], atLeast = false): string {
  if (value == null) return "—";
  const text = unit === "ms"
    ? (value >= 1000 ? `${(value / 1000).toFixed(2)} s` : `${Math.round(value)} ms`)
    : (value >= 1024 ? `${(value / 1024).toFixed(1)} MB` : `${Math.round(value)} KB`);
  return atLeast ? `> ${text}` : text;
}
