import type { CSSProperties } from "react";
import Link from "next/link";
import { ShareSection } from "@/components/share-section";
import { ArrowDownRight, ArrowRight, Braces, CircleCheck, CircleDashed, CircleX, Gauge } from "lucide-react";
import { challengeVerdict } from "@/lib/site-race/case-study";
import { medianOf, resultCell, RESULTS_CAP_MS, censoredOf, storyPairs } from "@/lib/site-race/results";
import { compare, drawRuleOf } from "@/lib/site-race/scoring";
import { PauseOffscreen } from "@/components/pause-offscreen";
import { ShowcaseTags } from "@/components/showcase-tags";
import styles from "./performance-lab-teaser.module.css";
import { F1Car, Hatchback, PrototypeCar } from "./race-cars";
import { SparklineDraw } from "./sparkline-draw";
import { SyncAnimations } from "./sync-animations";

/**
 * The chequered flag as a marshal holds it: the gloved hand at the pivot, a stick, and a cloth
 * built from six columns of chequers so a ripple can run from the stick to the free edge.
 */
function CheckeredFlag() {
  const columns = Array.from({ length: 6 }, (_, x) => (
    <g key={x} className={styles.flagCol} style={{ "--i": x } as CSSProperties}>
      <rect x={6 + x * 7} y="5" width="7" height="26" fill="#f5f4ee" />
      {[0, 1, 2, 3].filter((y) => (x + y) % 2 === 0).map((y) => <rect key={y} x={6 + x * 7} y={5 + y * 6.5} width="7" height="6.5" fill="#111" />)}
    </g>
  ));
  return (
    <svg viewBox="0 0 52 62" className={styles.flagSvg}>
      <rect x="3" y="2" width="2.6" height="57" rx="1.3" fill="#e3e5dc" />
      <g className={styles.flagCloth}>{columns}</g>
      <circle cx="4.3" cy="57.5" r="4.4" fill="#ff8a2e" stroke="#151714" strokeWidth="1.1" />
    </svg>
  );
}

/** One chequered flag on its stick, drawn upright with the foot of the stick at the origin. */
function RaceFlag() {
  return (
    <g className={styles.ctaFlag}>
      <rect x="-.9" y="-25" width="1.8" height="25" rx=".9" fill="#111" />
      <circle cy="-25.6" r="1.5" fill="#111" />
      <rect x="1" y="-24" width="12" height="9" fill="#fff" />
      {[0, 1, 2, 3].flatMap((c) => [0, 1, 2].filter((r) => (c + r) % 2 === 0).map((r) => <rect key={`${c}-${r}`} x={1 + c * 3} y={-24 + r * 3} width="3" height="3" fill="#111" />))}
      <rect x="1" y="-24" width="12" height="9" fill="none" stroke="#111" strokeWidth=".8" />
    </g>
  );
}

/** Two chequered flags crossed on their sticks: the second is the first, mirrored. */
function CrossedFlags() {
  return (
    <svg viewBox="0 0 33 28" className={styles.ctaFlags} aria-hidden="true">
      <g transform="translate(33 0) scale(-1 1)"><g transform="translate(10 27) rotate(24)"><RaceFlag /></g></g>
      <g transform="translate(10 27) rotate(24)"><RaceFlag /></g>
    </svg>
  );
}

const seconds = (value: number | null | undefined) => value == null ? "—" : `${(value / 1000).toFixed(1)}s`;
const capSeconds = Math.round(RESULTS_CAP_MS / 100) / 10;

export function PerformanceLabTeaser() {
  // Same medians as the lab's result block (lib/site-race/results-data.json, read through
  // lib/site-race/results.ts): phone on slow 4G, product page, one three-lane race per sample.
  // With no medians yet every figure reads "—" and the copy says the numbers are coming.
  const product = resultCell("model", "mobile");
  const lcp = (lane: "a" | "b" | "c") => medianOf(product, lane, "lcp");
  const lcpText = (lane: "a" | "b" | "c") => (censoredOf(product, lane, "lcp") ? `> ${capSeconds}s` : seconds(lcp(lane)));
  const verdict = challengeVerdict(storyPairs("home", "mobile").challenge);
  const gate = verdict.state === "pending"
    ? { tone: styles.gatePending, icon: CircleDashed, title: "Measurement pending", body: "The published home/mobile gate does not yet have a complete recorded result.", meta: "Gate: home · mobile · same content" }
    : verdict.state === "behind"
      ? { tone: styles.gateBehind, icon: CircleX, title: "Performance work continues", body: "The recorded Next.js build is still behind the optimized Astro benchmark on the published home/mobile gate.", meta: "Gate: home · mobile · same content" }
      : verdict.state === "level"
        ? { tone: styles.gatePassed, icon: CircleCheck, title: "Performance gate passed", body: "The Next.js rebuild stayed within the draw margin of the optimized Astro build on the published home/mobile gate.", meta: "Gate: home · mobile · same content" }
        : { tone: styles.gatePassed, icon: CircleCheck, title: "Performance gate passed", body: "On the published home/mobile gate, the rebuild met or beat B on every required timing.", meta: "Gate: home · mobile · same content" };
  const GateIcon = gate.icon;
  // The race cars, B and C, cross the line together when the race's own draw rule calls their LCP
  // medians a draw (lib/site-race/scoring.ts, as the lab's challenge verdict does). A gap past that
  // rule is at least a quarter of a run, so the slower car then trails clearly (.trailing).
  const lcpRule = drawRuleOf("lcp") ?? { abs: 0, rel: 0.05 };
  const duel = compare(lcp("b"), lcp("c"), "lower", lcpRule.abs, lcpRule.rel, { a: censoredOf(product, "b", "lcp"), b: censoredOf(product, "c", "lcp") });
  const lags = (lane: "b" | "c") => (lane === "b" ? duel === "b" : duel === "a");
  const trails = (lane: "b" | "c") => (lags(lane) ? ` ${styles.trailing}` : "");
  const finish = duel === "a" ? lcp("b") : (lcp("c") ?? lcp("b"));
  // Their lines in the loading chart end as the cars cross the line: at 58% of the cycle, or at 72% for
  // the one that trails (raceTrail). x is time at one pace for every line (202 units over 12–58%), so a
  // trailing line is the same rise stretched to 263.5. In a draw the two share one curve, and C is drawn
  // as dashes over B so that both colours show.
  const tied = !lags("b") && !lags("c");
  const finishAt = (lane: "b" | "c") => (lags(lane) ? 0.72 : 0.58);
  const riseTo = (lane: "b" | "c") => {
    const x = (v: number) => +(lags(lane) ? (v * 263.5) / 202 : v).toFixed(1);
    return `M0 100 C${x(46)} 98 ${x(78)} 86 ${x(110)} 62 S${x(170)} 18 ${x(202)} 14`;
  };

  return (
    <section className={styles.section} id="performance-lab" aria-labelledby="my-work-heading">
      <div className={`workspace-section-heading ${styles.sectionHeading}`}>
        <div className="share-heading"><h2 id="my-work-heading">Two optimization challenges. <em>One measured bar.</em></h2><ShareSection path="/#performance-lab" /></div>
        <ShowcaseTags tags={["Core Web Vitals", "Next.js", "Lighthouse", "Performance Regression Testing", "Browser Traces", "Astro", "Slow 4G Benchmarks"]} />
        {/* Figures in the copy: HR repo content/reports/pagespeed/2026-11-27-baseline.md and -after-optimization.md (round 2); lib/site-race/case-study.ts keeps the sources. */}
        <p className="workspace-heading-note">First, diagnose and optimize an unexpectedly slow Astro product. Then make a faithful Next.js rebuild no slower than the optimized result.</p>
      </div>
      <div className={styles.card}>
        <div className={styles.copy}>
          <div className={styles.kicker}><Gauge size={15} />Measured performance lab <span>Astro → Next.js 16</span></div>
          <div className={styles.challengeFlow} aria-label="Two optimization challenges">
            <div className={`${styles.challengeStep} ${styles.challengeAstro}`}>
              <span className={styles.challengeNo}>01</span>
              <span><small>Diagnose + optimize</small><strong>Original Astro <b>→</b> optimized Astro</strong></span>
            </div>
            <div className={`${styles.challengeStep} ${styles.challengeNext}`}>
              <span className={styles.challengeNo}>02</span>
              <span><small>Rebuild without regression</small><strong>Optimized Astro <b>→</b> Next.js 16</strong></span>
            </div>
          </div>
          <h3 id="performance-lab-title">A fast framework.<br /><span>A slow product.</span><br /><em>Then a harder benchmark.</em></h3>
          <p>I found and fixed what was slowing down the existing Astro site. Then I challenged myself to rebuild the same pages in Next.js and match the optimized version’s performance—not the original slow baseline.</p>
          <div className={styles.ctaGroup}>
            <Link className={styles.cta} href="/lab/site-race/#race"><CrossedFlags />Don’t take my word for it. Run the race.</Link>
            <span className={styles.ctaOr} aria-hidden="true">or</span>
            <Link className={styles.ctaSecondary} href="/lab/site-race/#challenge">Explore the challenge <ArrowRight size={17} /></Link>
            <a className={styles.ctaSecondary} data-analytics-id="challenge_your_website" data-challenge-input-cue href="/lab/site-race/#challenge-your-website">
              Challenge your website <ArrowRight size={17} aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className={styles.visual} aria-label="Animated comparison of the original Astro build, the optimized Astro build and the Next.js rebuild">
          <SyncAnimations />
          <PauseOffscreen />
          <div className={styles.visualHead}><span><i><b /><b /></i>Controlled product-page race · phone on slow 4G · {product ? `median of ${product.races} races` : "measurements pending"}</span><span className={styles.nextChip}>Two challenges</span></div>
          <div className={`${styles.scoreboard} ${styles.scoreboard3}`}>
            <div className={styles.scoreOriginal}><small>Baseline</small><span>Original Astro</span><strong>{lcpText("a")}</strong></div>
            <div className={styles.scoreOptimized}><small>Benchmark</small><span>Optimized Astro</span><strong>{lcpText("b")}</strong></div>
            <div className={styles.scoreNext}><small>Verified rebuild</small><span>Next.js 16</span><strong>{lcpText("c")}</strong></div>
          </div>
          <div className={styles.chartGrid}>
            <div className={styles.chartCard}>
              <div className={styles.chartTitle}><span>Loading progress</span><b><ArrowDownRight size={14} /> LCP</b></div>
              {/* Loading progress on the race's clock. x is time: every line is drawn at the same pace
                  (202 units over 12–58% of the cycle = 360 units over 12–94%). The race cars' lines end at
                  the dot, which lights as the first of them crosses the line (58%); the original keeps
                  crawling and stays under half, because its photo never arrives in the race. */}
              {/* Drawn on the compositor: each line is a whole, still path in its own <svg>, revealed by
                  an animated clip-path (the half-plane behind the pen, cut square to the stroke), with a
                  disc for the round cap riding at the pen point. That is the shape stroke-dashoffset
                  drew, frame by frame, without a repaint per frame. SparklineDraw builds those keyframes from the paths. */}
              <div className={styles.sparkline} aria-hidden="true">
                <svg viewBox="0 0 360 112" preserveAspectRatio="none"><path className={styles.gridLine} d="M0 24H360M0 56H360M0 88H360" /></svg>
                <div className={styles.lineOriginal} data-line="original" data-end="0.94">
                  <svg viewBox="0 0 360 112" preserveAspectRatio="none"><path className={styles.originalLine} d="M0 100 C60 99 110 95 160 88 S270 70 360 60" /></svg>
                  <svg viewBox="0 0 360 112" preserveAspectRatio="none"><circle className={styles.pen} r="2" /></svg>
                </div>
                <div className={styles.lineOptimized} data-line="optimized" data-end={finishAt("b")}>
                  <svg viewBox="0 0 360 112" preserveAspectRatio="none"><path className={styles.optimizedLine} d={riseTo("b")} /></svg>
                  <svg viewBox="0 0 360 112" preserveAspectRatio="none"><circle className={styles.pen} r="2" /></svg>
                </div>
                {/* Tied, C's dashes ride on B's line and B's pen is the head of both, so C needs no pen of its own. */}
                <div className={`${styles.lineNext}${tied ? ` ${styles.lineTied}` : ""}`} data-line="next" data-end={finishAt("c")}>
                  <svg viewBox="0 0 360 112" preserveAspectRatio="none"><path className={styles.nextLine} d={riseTo("c")} /></svg>
                  {tied ? null : <svg viewBox="0 0 360 112" preserveAspectRatio="none"><circle className={styles.pen} r="2" /></svg>}
                </div>
                <svg viewBox="0 0 360 112" preserveAspectRatio="none"><circle className={styles.chartDot} cx="202" cy="14" r="5" /></svg>
                {/* The optimized line's glow, in the chart's own units: the line's drop shadow used to be
                    blurred in the stretched viewBox, so its blur is a fraction of this box (σ = 6 units
                    of 360 × 112, which is what drop-shadow(0 0 6px) gave there), not a fixed number of pixels. */}
                <svg className={styles.sparkDefs} aria-hidden="true">
                  <filter id="race-optimized-glow" x="-10%" y="-60%" width="120%" height="220%" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
                    <feGaussianBlur in="SourceAlpha" stdDeviation={`${6 / 360} ${6 / 112}`} result="blur" />
                    <feFlood floodColor="#ff7fcf" floodOpacity="0.5333" />
                    <feComposite in2="blur" operator="in" result="glow" />
                    <feMerge><feMergeNode in="glow" /><feMergeNode in="SourceGraphic" /></feMerge>
                  </filter>
                </svg>
                <SparklineDraw />
              </div>
              <div className={styles.legend}><span><i className={styles.orange} />A · original</span><span><i className={styles.pink} />B · optimized</span><span><i className={styles.violet} />C · Next.js</span></div>
            </div>
            <div className={`${styles.gateCard} ${gate.tone}`}>
              <div className={styles.gateKicker}><GateIcon size={16} aria-hidden="true" /><span>Challenge 2 · verdict</span></div>
              <strong>{gate.title}</strong>
              <p>{gate.body}</p>
              <div className={styles.gateCost}><Braces size={15} aria-hidden="true" /><span>Larger client runtime, same performance bar</span></div>
              <small>{gate.meta}</small>
            </div>
          </div>
          <div className={styles.race} aria-hidden="true">
            <div className={styles.finishGlow} />
            {/* The line is painted across the track; the flag is a marshal's, above the track beyond it. */}
            <div className={styles.finishLine} />
            <div className={styles.flag}><CheckeredFlag /></div>
            <span className={styles.finishChip}>Finish · {seconds(finish)}</span>
            <div className={`${styles.lane} ${styles.laneNext}`}>
              <div className={`${styles.runner} ${styles.runnerNext}${trails("c")}`}><div className={styles.speedLines}><i /><i /><i /></div><div className={styles.carNext}><F1Car /></div></div>
            </div>
            <div className={styles.lane}>
              <div className={`${styles.runner} ${styles.runnerOptimized}${trails("b")}`}><div className={`${styles.speedLines} ${styles.speedLinesPink}`}><i /><i /><i /></div><div className={styles.carOptimized}><PrototypeCar /></div></div>
            </div>
            <div className={`${styles.lane} ${styles.laneOriginal}`}>
              <div className={`${styles.runner} ${styles.runnerOriginal}`}><div className={styles.carOriginal}><Hatchback /></div></div>
            </div>
          </div>
          <div className={styles.timeline} aria-hidden="true">
            <div className={styles.rail}><i className={styles.railFill} /><i className={styles.railHead} /></div>
            {/* What the track shows: the product page opening cold, from the request to its photo on screen. */}
            {/* Each checkpoint twice, grey and lime, cross-faded (see .checkpoint in the CSS). */}
            <span className={`${styles.checkpoint} ${styles.checkpoint0}`}><span><i />Page requested</span><span><i />Page requested</span></span>
            <span className={`${styles.checkpoint} ${styles.checkpoint2}`}><span><i />Photo on screen · {seconds(finish)}</span><span><i />Photo on screen · {seconds(finish)}</span></span>
          </div>
        </div>
      </div>
    </section>
  );
}
