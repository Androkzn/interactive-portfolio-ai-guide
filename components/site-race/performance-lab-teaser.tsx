import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, Gauge } from "lucide-react";
import { ShareSection } from "@/components/share-section";
import { ShowcaseTags } from "@/components/showcase-tags";
import { PauseOffscreen } from "@/components/pause-offscreen";
import { censoredOf, medianOf, resultCell, RESULTS_CAP_MS } from "@/lib/site-race/results";
import { compare, drawRuleOf } from "@/lib/site-race/scoring";
import { PhotoOriginalCar, PhotoOptimizedCar, PhotoNextCar } from "./photo-race-cars";
import { SyncAnimations } from "./sync-animations";
import { RaceMotion } from "./race-motion";
import { WinnerCorks } from "./winner-corks";
import loadingData from "@/lib/site-race/loading-dynamics-data.json";
import { loadingTimeline, positionAt, type LoadingDynamics } from "@/lib/site-race/loading-dynamics";
import styles from "./performance-lab-showcase.module.css";

function FrameworkLogo({ next = false }: { next?: boolean }) {
  return next ? (
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#111318" stroke="#fff" /><path d="M7 17V7h2l8 11M16 7v8" fill="none" stroke="#fff" strokeWidth="1.6" /></svg>
  ) : (
    <svg viewBox="0 0 24 28" aria-hidden="true"><path d="M8 2h8l6 18-7-2-3-10-3 10-7 2Z" fill="#fff" /><path d="M7 21c3 2 7 2 10 0-1 4-4 3-5 7-1-4-4-3-5-7Z" fill="#fb8155" /><path d="M7 21c3 2 7 2 10 0l-1 3H8Z" fill="#a584ff" /></svg>
  );
}
const seconds = (n: number | null | undefined) => n == null ? "—" : `${(n / 1000).toFixed(1)}s`;

export function PerformanceLabTeaser() {
  const product = resultCell("model", "mobile");
  const value = (lane: "a" | "b" | "c") => medianOf(product, lane, "lcp");
  // A refreshed score must ship with its own motion data; fail the export on a mixed cohort.
  if (loadingData.races !== product?.races || loadingData.capMs !== RESULTS_CAP_MS
    || (["a", "b", "c"] as const).some((lane) => loadingData.lanes[lane].lcpMs
      !== (censoredOf(product, lane, "lcp") ? null : value(lane)))) {
    throw new Error("Race summary and loading dynamics must come from the same measured cohort.");
  }
  const label = (lane: "a" | "b" | "c") => censoredOf(product, lane, "lcp") ? `>${RESULTS_CAP_MS / 1000}s` : seconds(value(lane));
  const benchmark = value("b"), rebuild = value("c");
  const lanes = [
    { id: "a", name: "Astro original", short: "Original", color: "var(--orange)" },
    { id: "b", name: "Astro optimized", short: "Optimized", color: "var(--coral)" },
    { id: "c", name: "Next.js rebuild", short: "Next.js", color: "var(--lime)" },
  ] as const;
  const rule = drawRuleOf("lcp") ?? { abs: 0, rel: 0.05 };
  const winner = lanes.find((candidate) => lanes.every((other) => other.id === candidate.id || compare(value(other.id), value(candidate.id), "lower", rule.abs, rule.rel, { a: censoredOf(product, other.id, "lcp"), b: censoredOf(product, candidate.id, "lcp") }) === "b"));
  const improvement = !censoredOf(product, "b", "lcp") && !censoredOf(product, "c", "lcp") && benchmark != null && benchmark > 0 && rebuild != null && rebuild < benchmark
    ? Math.round((1 - rebuild / benchmark) * 100) : null;
  // Crossings use recorded elapsed LCP after the start signal.
  const travel = (n: number | null | undefined) => ({ "--lcp-ms": n ?? RESULTS_CAP_MS }) as CSSProperties;
  return (
    <section id="performance-lab" className={styles.section} aria-labelledby="performance-lab-heading">
      <div className={`workspace-section-heading ${styles.sectionHeading}`}>
        <div className="share-heading"><h2 id="performance-lab-heading">Two optimization challenges. <em>One measured bar.</em></h2><ShareSection path="/#performance-lab" /></div>
        <ShowcaseTags tags={["Core Web Vitals", "Next.js", "Lighthouse", "Performance Regression Testing", "Browser Traces", "Astro", "Slow 4G Benchmarks"]} />
        <p className="workspace-heading-note">First, diagnose and optimize an unexpectedly slow Astro product. Then rebuild the same pages in Next.js and match or beat the optimized result.</p>
      </div>
      <div className={styles.showcase}><div className={styles.layout}>
        <div className={styles.copy}>
          <div className={styles.eyebrow}><Gauge size={18} aria-hidden="true" /><span>Measured performance lab · Astro → Next.js 16</span></div>
          <h3 id="performance-lab-title">Optimize once.<br /><em>Then beat the benchmark.</em></h3>
          <p className={styles.description}>A fast framework doesn’t guarantee a fast experience. Watch when the main product image becomes visible—and which build gets there first.</p>
          <dl className={styles.challengeDetails}>
            <div><dt>Find the real bottleneck</dt><dd>On the home page, <b>5 MB of decorative layers</b> competed with the hero image. I isolated the cause in browser traces, then deferred offscreen assets and early hydration.</dd></div>
            <div><dt>Rebuild without regression</dt><dd>I checked <b>nine pages with DOM, screenshot and user-journey comparisons</b>. Then I fixed framework loading and prefetch contention to meet the optimized Astro benchmark.</dd></div>
          </dl>
          <div className={styles.actions}>
            <div className={styles.mainActions}><Link className={styles.primary} href="/lab/site-race/#race">
              <svg className={styles.raceFlag} viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><defs><pattern id="race-checks" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#f8ffe8" /><path d="M0 0h3v3H0zm3 3h3v3H3z" fill="#17210d" /></pattern></defs><path d="M5 3v22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><path className={styles.flagCloth} d="M6 4c5-3 11 3 17 0v13c-6 3-12-3-17 0Z" fill="url(#race-checks)" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>
              Run the race
            </Link>
            <div className={styles.exploreRow}><span>or</span><Link href="/lab/site-race/#race-results">Explore challenges <ArrowRight size={19} aria-hidden="true" /></Link></div></div>
            <a className={styles.secondary} data-analytics-id="challenge_your_website" data-challenge-input-cue href="/lab/site-race/#challenge-your-website">Challenge your website <ArrowRight size={20} aria-hidden="true" /></a>
          </div>
        </div>
        <div className={styles.panel} data-race-visual>
          <RaceMotion dynamics={loadingData as LoadingDynamics} /><WinnerCorks /><SyncAnimations /><PauseOffscreen />
          <div className={styles.panelHead}>
            <strong>Same content. Same test conditions.</strong>
            <dl className={styles.conditions}>
              <div><dt>Device</dt><dd>Chrome · mobile <b>390 × 844</b> · DPR 2<br /><b>4× CPU</b> slowdown</dd></div>
              <div><dt>Network</dt><dd><b>Slow 4G</b> · <b>150 ms</b> latency<br />1.6 Mbps ↓ · 0.75 Mbps ↑</dd></div>
              <div><dt>Cache</dt><dd><b>Cold browser</b> · warmed CDN<br />Same content · simultaneous starts</dd></div>
              <div><dt>Sample</dt><dd>Median of <b>{product?.races ?? "—"} runs</b></dd></div>
            </dl>
          </div>
          <div className={styles.panelBody}>
            <div className={styles.metrics} aria-label={`Product-page LCP, median of ${product?.races ?? 0} recorded races`}>
              <div className={styles.baseline}><span>Original Astro</span><strong>{label("a")}</strong></div><div className={styles.benchmark}><span>Optimized Astro</span><strong>{label("b")}</strong></div><div className={styles.rebuild}><span>Next.js rebuild</span><strong>{label("c")}</strong></div>
            </div>
            <div className={styles.startLights} aria-hidden="true">{[0, 1, 2, 3, 4].map((light) => <span key={light}><i /><i /></span>)}</div>
            <div className={styles.raceStage}>
              {winner && <div className={styles.winnerBanner} data-race-winner={winner.id} style={{ "--celebration-delay": `${1.6 + (value(winner.id) ?? RESULTS_CAP_MS) / 1000 + .65}s` } as CSSProperties} aria-hidden="true">
                <div className={styles.winnerArt}>
                  <img className={styles.winnerTrophy} src={winner.id === "c" ? "/site-race/winner-trophy-v3.webp" : "/site-race/winner-trophy-plain.webp"} width="640" height="960" alt="" loading="lazy" decoding="async" />
                  {["left", "right"].map(side => <span className={`${styles.champagneBottle} ${side === "left" ? styles.bottleLeft : styles.bottleRight}`} key={side}>
                    <img className={styles.bottleArt} src="/site-race/champagne-bottle-v1.webp" width="240" height="720" alt="" loading="lazy" decoding="async" />
                    <span className={styles.champagneSpray}><img src="/site-race/champagne-spray-v1.webp" width="480" height="720" alt="" loading="lazy" decoding="async" /></span>
                    <i className={styles.champagneCork} data-champagne-cork-origin={side} />
                  </span>)}
                  <i className={styles.trophyGlint} />
                  <span className={styles.champagneParticles}>{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ "--particle-x": `${(i % 2 ? 1 : -1) * (28 + (i * 23) % 100)}px`, "--particle-y": `${-35 - (i * 17) % 85}px`, "--particle-fall": `${20 + (i * 19) % 65}px`, "--particle-turn": `${i * 47}deg`, "--particle-stagger": `${(i % 5) * .035}s` } as CSSProperties} />)}</span>
                </div>
                <strong>{winner.id === "c" ? "Next.js" : winner.id === "b" ? "Optimized Astro" : "Original Astro"} wins<small>{label(winner.id)} LCP{winner.id === "c" && improvement != null ? ` · ${improvement}% faster than optimized Astro` : ""}</small></strong>
              </div>}
              <div className={styles.track} aria-label="Original Astro, optimized Astro and Next.js rebuild: animated loading comparison">
              <div className={styles.lane}><div className={styles.tireMarks} data-race-marks="a" aria-hidden="true"><i /><i /></div><i className={styles.startLine} aria-hidden="true" /><span className={styles.laneLabel}><FrameworkLogo />Astro original</span><div className={styles.finishLine} aria-hidden="true"><i className={styles.finishGlow} data-race-finish="a" /></div><div className={`${styles.runner} ${styles.original}`} data-race-car="original" data-race-lane="a" aria-hidden="true"><PhotoOriginalCar /></div><span className={styles.finishValue} data-race-value="a">{label("a")}</span></div>
              <div className={styles.lane}><div className={styles.tireMarks} data-race-marks="b" aria-hidden="true"><i /><i /></div><i className={styles.startLine} aria-hidden="true" /><span className={styles.laneLabel}><FrameworkLogo />Astro optimized</span><div className={styles.finishLine} aria-hidden="true"><i className={styles.finishGlow} data-race-finish="b" /></div><div className={styles.runner} data-race-car="measured" data-race-lane="b" style={travel(benchmark)} aria-hidden="true"><PhotoOptimizedCar /></div><span className={`${styles.finishValue} ${styles.coral}`} data-race-value="b">{label("b")}</span></div>
              <div className={styles.lane}><div className={styles.tireMarks} data-race-marks="c" aria-hidden="true"><i /><i /></div><i className={styles.startLine} aria-hidden="true" /><span className={styles.laneLabel}><FrameworkLogo next />Next.js rebuild</span><div className={styles.finishLine} aria-hidden="true"><i className={styles.finishGlow} data-race-finish="c" /></div><div className={styles.runner} data-race-car="measured" data-race-lane="c" style={travel(rebuild)} aria-hidden="true"><PhotoNextCar /></div><span className={`${styles.finishValue} ${styles.lime}`} data-race-value="c">{label("c")}</span></div>
              </div>
            </div>
            <figure className={styles.chart} aria-labelledby="race-chart-title">
              <figcaption className={styles.chartHeading}><span id="race-chart-title">LCP — lower is faster</span></figcaption>
              <div className={styles.chartPlot}>
                {lanes.map(({ id, name, short, color }) => {
                  const measured = value(id);
                  const capped = censoredOf(product, id, "lcp");
                  const displayed = capped ? `>${RESULTS_CAP_MS / 1000}s` : measured == null ? "—" : `${(measured / 1000).toFixed(3)}s`;
                  return <div key={id} className={styles.chartRow} role="img" style={{ "--bar-color": color } as CSSProperties} aria-label={`${name}: ${displayed} median LCP. Animated loading stages${capped ? "; image still loading at the measurement limit" : ""}.`}>
                    <span className={styles.chartName} aria-hidden="true">{short}</span>
                    <div className={styles.chartTrack} aria-hidden="true"><i className={`${styles.chartBar} ${capped ? styles.cappedBar : ""}`} data-race-bar={id === "a" ? "original" : "measured"} data-race-lane={id} style={{ transform: `scaleX(${positionAt(loadingTimeline(loadingData.lanes[id]), Infinity)})` }} /></div>
                    <strong className={styles.chartValue} data-race-readout={id} aria-hidden="true">{displayed}</strong>
                  </div>;
                })}
                <div className={styles.chartAxis} aria-hidden="true"><span>Response</span><span>Image load</span><span>Visible</span></div>
              </div>
              <div className={styles.chartNote}>
                <strong>Animation based on real loading data</strong>
                <p>Median of {loadingData.races} measured runs. Cars and bars follow the same loading stages, with motion interpolated between measured milestones.</p>
                {censoredOf(product, "a", "lcp") && <small>Original Astro keeps moving to represent an unfinished load—not a measured download percentage. Its image was still loading at {RESULTS_CAP_MS / 1000}s.</small>}
                {improvement != null && <span>{improvement}% lower LCP vs optimized Astro</span>}
              </div>
            </figure>
          </div>
        </div>
      </div></div>
    </section>
  );
}
