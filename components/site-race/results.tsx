"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { ArrowUp, ChevronDown } from "lucide-react";
import { RACE_PRESETS, LANE_PRESETS, type LaneId } from "@/packages/contracts/src/site-race";
import { pairResult, racesBehind, resultCell, RESULTS_CAP_MS, type PairMetric, type ResultCell } from "@/lib/site-race/results";
import { PauseOffscreen } from "@/components/pause-offscreen";
import styles from "./results.module.css";

// The three builds across the site, mobile profile (390 px, slow 4G, 4× CPU): medians of three-lane
// races in lib/site-race/results-data.json (scripts/site-race/build-results.mjs), read through
// lib/site-race/results.ts, which tolerates a file with no data yet. Every row shows all three
// lanes, then the two stories: the case study's gain (A → B) and the challenge's outcome (C against
// B), each under the race's own draw rule: a gap within single-run noise reads "≈ same", never a win.
// A median that hit its cap is "> cap" and hatched.

const LANES: LaneId[] = ["a", "b", "c"];
const BAR: Record<LaneId, string> = { a: styles.barA, b: styles.barB, c: styles.barC };
const KEY: Record<LaneId, string> = { a: styles.keyA, b: styles.keyB, c: styles.keyC };
const label = (lane: LaneId) => RACE_PRESETS[LANE_PRESETS[lane]].label;
const CAP_S = Math.round(RESULTS_CAP_MS / 100) / 10;

type Unit = "s" | "ms" | "MB";
type Spec = { key: string; label: string; sub: string; unit: Unit; hero?: boolean };
type Row = Spec & {
  values: Partial<Record<LaneId, { shown: number; capped: boolean; w: number }>>;
  caseStudy: PairMetric | null;
  challenge: PairMetric | null;
};

const shown = (unit: Unit, v: number) => (unit === "s" ? Number((v / 1000).toFixed(2)) : unit === "MB" ? Number((v / 1024).toFixed(2)) : Math.round(v));
const metricOf = (page: "home" | "model", base: LaneId, candidate: LaneId, key: string) => pairResult(page, "mobile", base, candidate)?.metrics.find((m) => m.key === key) ?? null;

function row(page: "home" | "model", cell: ResultCell | null, spec: Spec): Row | null {
  if (!cell) return null;
  const raw = Object.fromEntries(LANES.map((lane) => [lane, cell.lanes[lane]?.[spec.key]])) as Partial<Record<LaneId, number | null | undefined>>;
  const present = LANES.filter((lane) => typeof raw[lane] === "number");
  if (present.length < 2) return null;
  const top = Math.max(1e-9, ...present.map((lane) => raw[lane] as number));
  const values = Object.fromEntries(present.map((lane) => [lane, { shown: shown(spec.unit, raw[lane] as number), capped: !!cell.censored[lane]?.[spec.key], w: Math.max(0.02, (raw[lane] as number) / top) }]));
  return { ...spec, values, caseStudy: metricOf(page, "a", "b", spec.key), challenge: metricOf(page, "b", "c", spec.key) };
}

/** The case study's gain, A → B: "4.2×" faster, or "≈" within noise; "> 4.2×" when A was stopped at the cap. */
function gainText(m: PairMetric | null): { text: string; word: string; atLeast: boolean } | null {
  if (!m || m.base == null || m.candidate == null || m.outcome == null) return null;
  if (m.outcome === "draw") return { text: "≈", word: "about the same", atLeast: false };
  const r = m.base / Math.max(m.candidate, 1e-9);
  const better = m.outcome === "better";
  const x = better ? r : 1 / r;
  return { text: `${x >= 9.5 ? Math.round(x) : x.toFixed(1)}×`, word: better ? "better than the original" : "worse than the original", atLeast: better && !!m.baseAtLeast };
}

/** The challenge, C against B: within noise ("no slower"), faster, or slower, with the gap in %. */
function challengeText(m: PairMetric | null): string | null {
  if (!m || m.base == null || m.candidate == null || m.outcome == null) return null;
  if (m.outcome === "draw") return "≈ same as B";
  const pct = Math.round(Math.abs(1 - m.candidate / Math.max(m.base, 1e-9)) * 100);
  return m.outcome === "better" ? `${pct}% better than B` : `${pct}% worse than B`;
}

const firstLoad = (product: boolean): Spec[] => [
  { key: "lcp", label: product ? "Product photo on screen" : "Main content on screen", sub: "Largest contentful paint", unit: "s", hero: true },
  { key: "load", label: "Page fully loaded", sub: "Load event", unit: "s" },
  { key: "fullPageKb", label: "Data downloaded", sub: "Page weight", unit: "MB" },
  ...(product ? [] : [{ key: "tbt", label: "Page frozen while loading", sub: "Total blocking time", unit: "ms" } as Spec]),
];

const home = resultCell("home", "mobile");
const model = resultCell("model", "mobile");
const RACES = racesBehind([home, model]);
const GROUPS = [
  { id: "product", title: "Product page", note: "A pump model's page, opened cold: its large product render is the main content.", rows: firstLoad(true).map((s) => row("model", model, s)) },
  { id: "home", title: "Home page", note: "The first page a visitor opens, cold.", rows: firstLoad(false).map((s) => row("home", home, s)) },
  { id: "journey", title: "Then the visitor taps on", note: "From the catalogue, a tap on the HR40-5RZ card: scroll to it, tap, wait for the page.", rows: [
    row("home", home, { key: "tap:hr40-5rz:content", label: "Tap → product page", sub: "Its heading on screen", unit: "s", hero: true }),
    row("home", home, { key: "tap:hr40-5rz:image", label: "Tap → product photo", sub: "Loaded, decoded, painted", unit: "s" }),
  ] },
  { id: "return", title: "And comes back", note: "The home page again in the same browser, cache on.", rows: [
    row("home", home, { key: "repeatLcp", label: "Main content again", sub: "Largest contentful paint", unit: "s" }),
    row("home", home, { key: "repeatKb", label: "Downloaded again", sub: "What the cache did not cover", unit: "MB" }),
  ] },
].map((group) => ({ ...group, rows: group.rows.filter((item): item is Row => item !== null) })).filter((group) => group.rows.length > 0);

const firstLoads = GROUPS.filter(({ id }) => id === "home" || id === "product");
const overview = (firstLoads.length ? firstLoads : GROUPS.slice(0, 1)).map((group) => ({
  ...group,
  rows: [group.rows.find((item) => item.hero) ?? group.rows[0]],
}));
const detailedGroups = GROUPS.map((group) => {
  const featured = overview.find(({ id }) => id === group.id);
  return {
    ...group,
    id: featured ? `${group.id}-details` : group.id,
    rows: group.rows.filter((item) => !featured?.rows.includes(item)),
  };
}).filter((group) => group.rows.length > 0);

const anyCapped = GROUPS.some((group) => group.rows.some((r) => Object.values(r.values).some((v) => v?.capped)));
const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

export function RaceResults() {
  return (
    <section id="race-results" className={styles.results} aria-labelledby="race-results-title" tabIndex={-1}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.top}>
        <div>
          <p className={styles.kicker}><i aria-hidden="true" />Measured in the race · phone on slow 4G</p>
          <h2 id="race-results-title" className={styles.title}>
            Three builds, same pages.<br /><span>{GROUPS.length ? "Medians of the same three-lane races." : "Fresh medians are being recorded."}</span>
          </h2>
          <p className={styles.lede}>
            A is the original baseline, B the optimized benchmark, and C the verified rebuild. A → B shows challenge 1;
            C against B shows challenge 2 on each published metric.
          </p>
        </div>
        <p className={styles.ctaWrap}>
          <span>Don&apos;t take my word for it.</span>
          <a className={styles.cta} href="#race"><span className={styles.ctaGlow} aria-hidden="true" /><span className={styles.ctaLift} aria-hidden="true" /><span className={styles.ctaRing} aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></span><span className={styles.ctaFace} aria-hidden="true" />Race it yourself <ArrowUp size={18} aria-hidden="true" /></a>
        </p>
        <PauseOffscreen />
      </div>

      {GROUPS.length ? (
        <div className={styles.board}>
          <div className={styles.head}>
            <span className={styles.colLabel}>Metric</span>
            <p className={styles.legend}>
              {LANES.map((lane) => <span key={lane}><i className={KEY[lane]} aria-hidden="true" />{lane.toUpperCase()} · {label(lane)}</span>)}
              {anyCapped && <span><i className={styles.keyCapped} aria-hidden="true" />Still loading at the {CAP_S}&nbsp;s cut-off</span>}
            </p>
            <span className={cx(styles.colLabel, styles.colGain)}>A → B · C vs B</span>
          </div>
          {overview.map((group) => <Group key={group.id} {...group} />)}
          {detailedGroups.length > 0 && (
            <details className={styles.details}>
              <summary>Detailed race metrics <ChevronDown size={18} aria-hidden="true" /></summary>
              <div className={styles.detailGroups}>
                {detailedGroups.map((group) => <Group key={group.id} {...group} />)}
              </div>
            </details>
          )}
        </div>
      ) : (
        // No three-lane medians yet (the snapshots are re-measured after each re-freeze): say so, never fail.
        <p className={styles.pending} role="status">
          The frozen builds are being re-measured in repeated three-lane races. No numbers are shown here until the medians are
          in; the live race above already runs all three.
        </p>
      )}

      {RACES !== null && (
        <footer className={styles.foot}>
          <ul className={styles.facts}>
            <li>Medians of {RACES} three-lane races per page, in the same cloud Chrome as the race above.</li>
            <li>&ldquo;≈&rdquo; means the gap is within what two runs of the same build differ by: the race calls it a draw.</li>
          </ul>
        </footer>
      )}
    </section>
  );
}

/** One page's rows. They replay the race once the group scrolls into view: every bar grows at the
 *  same speed, so the shorter ones stop early and the verdicts land when the slowest finishes. */
function Group({ id, title, note, rows }: { id: string; title: string; note: string; rows: Row[] }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Set on the element directly: the CSS waits for it, and nothing needs a re-render.
    const play = () => { el.dataset.play = ""; };
    if (typeof IntersectionObserver === "undefined") return play();
    const io = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { play(); io.disconnect(); }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={ref} className={styles.group} aria-labelledby={`race-results-${id}`}>
      <h3 id={`race-results-${id}`} className={styles.groupTitle}>{title}<small>{note}</small></h3>
      <ol className={styles.rows}>
        {rows.map((r, index) => {
          const gain = gainText(r.caseStudy);
          const challenge = challengeText(r.challenge);
          const wmax = Math.max(...Object.values(r.values).map((v) => v?.w ?? 0));
          return (
            <li key={r.label} className={cx(styles.row, r.hero && styles.rowHero, gain?.text === "≈" && styles.rowSame)} style={{ "--i": index, "--wmax": wmax } as CSSProperties}>
              <div className={styles.metric}><b>{r.label}</b><small>{r.sub}</small></div>
              <div className={styles.bars}>
                {LANES.map((lane) => {
                  const v = r.values[lane];
                  if (!v) return null;
                  return (
                    <div key={lane} className={cx(styles.bar, BAR[lane], v.capped && styles.capped)} style={{ "--w": v.w } as CSSProperties}>
                      <i aria-hidden="true" /><span className={styles.value}><span className={styles.sr}>{label(lane)}: </span>{v.capped ? "> " : ""}{v.shown} {r.unit}</span>
                    </div>
                  );
                })}
              </div>
              <p className={styles.gain}>
                {gain && <strong>{gain.atLeast && <><span className={styles.sr}>over </span><span className={styles.gt} aria-hidden="true">&gt;</span></>}{gain.text}</strong>}
                {gain && <small>{gain.word}</small>}
                {challenge && <small className={styles.challenge}>C: {challenge}</small>}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
