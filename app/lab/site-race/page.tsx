import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft, Braces, ChevronDown, Dices, EyeOff, Gauge, Globe, Hand, House, Info, Mail, Phone,
  RotateCcw, Scale, Snowflake, Swords, Timer, Trophy, Type, Users,
} from "lucide-react";
import { PauseOffscreen } from "@/components/pause-offscreen";
import { LabExperience } from "@/components/site-race/lab-experience";
import { CaseStudy } from "@/components/site-race/case-study/case-study";
import { Challenge } from "@/components/site-race/case-study/challenge";
import { LabIntro } from "@/components/site-race/case-study/lab-intro";
import { MethodBox } from "@/components/site-race/case-study/method-box";
import { Migration } from "@/components/site-race/case-study/migration";
import type { PairResult } from "@/lib/site-race/case-study";
import { contactUrl, emailUrl, githubUrl, phoneUrl } from "@/lib/site-links";
import styles from "@/components/site-race/lab-page.module.css";

// PLACEHOLDER(race engine): the three-lane race's medians, one pair per comparison, in the PairResult
// shape from lib/site-race/case-study.ts (per-metric medians plus the race's own better/draw/worse
// outcome for the candidate). Until a reader of the three-lane results data exists, both stay null
// and the page says the live numbers are pending; it never shows a verdict it does not have.
const liveCaseStudy: PairResult | null = null; // base "a", candidate "b": the case study, live
const liveChallenge: PairResult | null = null; // base "b", candidate "c": the challenge verdict

// The original home page's weight on a phone (PageSpeed baseline, 5,903 KiB) over the race's slow-4G
// link (1.6 Mbps), bytes alone.
const ORIGINAL_HOME_KIB = 5903;
const fullLoadSeconds = Math.round((ORIGINAL_HOME_KIB * 1024 * 8) / 1.6e6);

// How long the live race waits at each step before it stops a lane. Mirrors RACE_CAPS in
// packages/contracts (the Worker's LANE_CAP_MS and navigation caps); import it from there once it exists.
const RACE_CAPS = { firstPageMs: 10_000, repeatMs: 10_000, tapMs: 10_000 } as const;
const capSeconds = (capMs: number) => `${Math.round(capMs / 100) / 10} s`;

/** The research behind the cap (links checked 2026-11-24); same sources as the race's own note. */
const PATIENCE_SOURCES = {
  limits: { name: "Nielsen Norman Group", title: "Response Times: The 3 Important Limits", href: "https://www.nngroup.com/articles/response-times-3-important-limits/" },
  website: { name: "Nielsen Norman Group", title: "Website Response Times", href: "https://www.nngroup.com/articles/website-response-times/" },
  mobile: { name: "Google, 2016", title: "The need for mobile speed", href: "https://blog.google/products/admanager/the-need-for-mobile-speed/" },
} as const;
// Links are plain text site-wide (globals.css), so a source carries the site's underline itself.
const sourceLink = { textDecoration: "underline", textDecorationColor: "#bdb3ec", textDecorationThickness: 2, textUnderlineOffset: 3 } as const;
function Source({ source }: { source: (typeof PATIENCE_SOURCES)[keyof typeof PATIENCE_SOURCES] }) {
  return <a href={source.href} target="_blank" rel="noreferrer" title={source.title} style={sourceLink}>{source.name}</a>;
}

// The order the Worker runs it (apps/site-race-api/src/navigation.ts): cold load, repeat view, then the taps.
const visit: { icon: LucideIcon; title: string; who: string; scored: string[] | null; limit: string }[] = [
  { icon: House, title: "Home page, cold", who: "First visit: empty browser, CDNs warmed for every lane.", scored: ["Speed", "Smoothness", "Weight", "Edge cache", "Search"], limit: `Until loaded and quiet (TTI) · ${capSeconds(RACE_CAPS.firstPageMs)} max` },
  { icon: RotateCcw, title: "Return visit: home again", who: "Returning visitor, cache on.", scored: ["Repeat visit"], limit: `Until loaded · ${capSeconds(RACE_CAPS.repeatMs)} max` },
  { icon: Hand, title: "Tap to a list page", who: "A tap on a link (desktop: a click).", scored: null, limit: `Until its main image paints · ${capSeconds(RACE_CAPS.tapMs)} max` },
  { icon: Hand, title: "Tap to a product page", who: "A tap on a link (desktop: a click).", scored: ["Next page"], limit: `Until its main image paints · ${capSeconds(RACE_CAPS.tapMs)} max` },
];

const verdict: { icon: LucideIcon; text: string }[] = [
  { icon: Snowflake, text: "Every lane's CDN is warmed the same way first; then each timed browser starts cold, with an empty cache. All three launch together and run the same steps." },
  { icon: Scale, text: "A gap smaller than two runs of the same build differ by is a draw. The thresholds come from racing each build against itself." },
  { icon: Timer, text: "A lane cut off at a step's limit shows “> limit”: a lower bound, so it can lose but never win." },
  { icon: Trophy, text: "Lanes are compared in pairs: B against A for the case study, C against B for the challenge." },
  { icon: Gauge, text: "The 0–100 scorecard applies Lighthouse 10's weights to the home page: an estimate, not a Lighthouse report." },
];

const caveats: { icon: LucideIcon; text: ReactNode }[] = [
  { icon: Dices, text: <><b>One race is one sample.</b> Close calls can flip between runs; the published numbers are medians of repeated races.</> },
  { icon: Users, text: <><b>Lab, not field.</b> One controlled phone profile (and a desktop option), no real-user data until the site launches.</> },
  { icon: Braces, text: <><b>Different amounts of JavaScript.</b> Astro ships script only for its islands; Next.js ships the React runtime on every page. Where images do not dominate, B&apos;s main thread can be the freer one.</> },
  { icon: Type, text: <><b>A fallback font on a phone.</b> On a first visit a lane may paint in a metric-matched fallback before Inter arrives, so screens can briefly differ in typeface.</> },
  { icon: EyeOff, text: <><b>Preview hosts.</b> All three copies are marked noindex on purpose, so the Indexable check fails for each of them.</> },
  { icon: Globe, text: <><b>Frozen copies.</b> Each lane loads a frozen static snapshot, not a live site. A and B never change; C changes only when it gets performance work.</> },
  { icon: Swords, text: <><b>Your site.</b> In the challenger round it races on the first page only. Public http(s) domains, two races a minute.</> },
];

const fullMethod: ReactNode[] = [
  <><b>Timings</b> come from the page&apos;s own PerformanceObserver (paint, largest-contentful-paint, layout-shift and longtask entries) and Navigation Timing.</>,
  <><b>The home page is done</b> at its load event once it is interactive: the first 5 s with no long task and at most two requests in flight (Lighthouse&apos;s TTI rule). Blocking time counts from first contentful paint to that point.</>,
  <><b>Bytes</b> are what crossed the wire: compressed, headers included, per request from Chrome&apos;s network events.</>,
  <><b>Between steps</b> the throttle is lifted while the previous page finishes downloading; each step then runs under the full profile.</>,
  <><b>A tap</b> is touchstart, 100 ms on the glass, then touchend (desktop: 300 ms of hover, then a click). Bytes count from the scroll to the link, times from the tap.</>,
  <><b>“Main image”</b> means the new page&apos;s largest visible image is loaded, decoded and painted.</>,
  <><b>The first tap</b> is shown under each lane; the Next page round scores the second one.</>,
  <><b>Speed Index</b> comes from the screencast frames, computed the way speedline does it.</>,
  <><b>Requests still downloading</b> when a lane stops are drawn hatched on the waterfall.</>,
];

const title = "Making a fast framework's site fast: an Astro performance case study and a Next.js challenge · Andrei Tekhtelev";
const description =
  "A product site built with Astro took 16.1 s to show its main photo on a phone. The diagnosis, the fixes (LCP 16.1 s → 2.1 s, Lighthouse 71 → 99), and a live three-lane race: the original, the optimized Astro build, and a Next.js rebuild that has to keep up.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/lab/site-race/" },
  openGraph: { type: "article", url: "/lab/site-race/", title, description },
};

export default function Page() {
  return (
    <div className="case-page" id="top">
      <header className="case-page-header">
        <Link className="wordmark" href="/">
          <span className="wordmark-avatar">
            <img className="wordmark-photo" src="/images/andrei-tekhtelev-avatar-240.webp" alt="" aria-hidden="true" />
            <span className="wordmark-presence" />
          </span>
          <span className="wordmark-name">ANDREI<br /><b>TEKHTELEV</b></span>
        </Link>
        <nav className="header-contact" aria-label="Contact links">
          <a href={contactUrl} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn"><img className="brand-logo brand-logo-linkedin" src="/images/brand/linkedin.svg" alt="" aria-hidden="true" /><span>LinkedIn</span></a>
          <a href={emailUrl} aria-label="Email Andrei" title="Email Andrei"><Mail size={20} strokeWidth={2.1} aria-hidden="true" /><span>Email</span></a>
          <a href={phoneUrl} aria-label="Call Andrei" title="Call Andrei"><Phone size={20} strokeWidth={2.1} aria-hidden="true" /><span>Call</span></a>
          <a href={githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub"><img className="brand-logo brand-logo-github" src="/images/brand/github.svg" alt="" aria-hidden="true" /><span>GitHub</span></a>
        </nav>
        <PauseOffscreen />
      </header>

      <main className={styles.main}>
        <Link className={styles.back} href="/#performance-lab"><ArrowLeft size={15} aria-hidden="true" /> Back to the portfolio</Link>

        <LabIntro />

        <LabExperience />

        <CaseStudy live={liveCaseStudy} />

        <Migration />

        <Challenge result={liveChallenge} />

        <section className={styles.section} aria-labelledby="lab-visit">
          <h2 id="lab-visit">How the race is measured, and what it does not prove.</h2>
          <div className={styles.visit}>
            <h3 className={styles.subhead}>One press, one visit: four measured steps, the same for all three lanes</h3>
            <ol className={styles.steps}>
              {visit.map(({ icon: Icon, title: name, who, scored, limit }, index) => (
                <li key={name} className={styles.step}>
                  <span className={styles.stepNo} aria-hidden="true">{index + 1}</span>
                  <div className={styles.stepBody}>
                    <p className={styles.stepTitle}><Icon size={16} aria-hidden="true" /> {name}</p>
                    <p className={styles.stepWho}>{who}</p>
                    {scored ? (
                      <div className={styles.stepScored}>
                        <span className={styles.label}>Scored in</span>
                        <ul className={styles.chips}>{scored.map((round) => <li key={round}><b>{round}</b></li>)}</ul>
                      </div>
                    ) : (
                      <p className={styles.unscored}>Shown, not scored</p>
                    )}
                    <p className={styles.stepLimit}><Timer size={13} aria-hidden="true" /> {limit}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className={styles.stepNote}>
              <Info size={15} aria-hidden="true" />
              <span>The cache stays on after the first page, as in a real browser. Before each step the previous page may finish downloading, so every step measures only itself.</span>
            </p>
          </div>

          <MethodBox />
          <div className={styles.panel}>
            <h3>Who wins</h3>
            <ul className={styles.points}>
              {verdict.map(({ icon: Icon, text }) => <li key={text}><Icon size={17} aria-hidden="true" /><span>{text}</span></li>)}
            </ul>
          </div>

          {/* The method's wording (the race lane's short version is PatienceWhy in components/site-race/patience.tsx), plus lane A's full load. */}
          <p className={styles.parity}>
            <Timer size={18} aria-hidden="true" />
            <span>
              <b>No step waits longer than {capSeconds(RACE_CAPS.firstPageMs)}, a visitor&apos;s patience:</b> 10 seconds is about the limit for keeping a user&apos;s attention
              (<Source source={PATIENCE_SOURCES.limits} />), and a 10-second delay will often make users leave a site (<Source source={PATIENCE_SOURCES.website} />).
              {" "}On phones, 53% of visits are likely to be abandoned if pages take longer than 3 seconds to load (<Source source={PATIENCE_SOURCES.mobile} />);
              a page still loading by then scores &ldquo;&gt; {capSeconds(RACE_CAPS.firstPageMs)}&rdquo;.
              {/* Physics, not a cap: lane A's measured home page weight over the race's 1.6 Mbps link. */}
              {" "}Lane A&apos;s home page weighs {(ORIGINAL_HOME_KIB / 1024).toFixed(1)} MB: at 1.6 Mbps that alone needs about {fullLoadSeconds} s to arrive, so the race stops where a visitor would rather than wait for it.
            </span>
          </p>

          <div className={styles.caveats}>
            <h3><Info size={18} aria-hidden="true" /> What one race does not prove</h3>
            <ul>
              {caveats.map(({ icon: Icon, text }, index) => <li key={index}><Icon size={17} aria-hidden="true" /><span>{text}</span></li>)}
            </ul>
          </div>

          <details className={styles.fullMethod}>
            <summary>
              <span>The full method</span>
              <small>Timings, finish lines, bytes and taps</small>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <ul className={styles.list}>
              {fullMethod.map((item, index) => <li key={index}>{item}</li>)}
            </ul>
          </details>
        </section>
      </main>
    </div>
  );
}
