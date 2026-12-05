"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowUp, ChevronDown } from "lucide-react";
import { RACE_PRESETS, LANE_PRESETS, type LaneId, type RacePageId, type RaceProfile } from "@/packages/contracts/src/site-race";
import { censoredOf, medianOf, pairResult, resultCell, RESULTS_CAP_MS, type PairMetric, type ResultCell } from "@/lib/site-race/results";
import { PauseOffscreen } from "@/components/pause-offscreen";
import styles from "./results.module.css";

// The three builds across the site: medians of three-lane
// races in lib/site-race/results-data.json (scripts/site-race/build-results.mjs), read through
// lib/site-race/results.ts, which tolerates a file with no data yet. Every row shows all three
// lanes, then the two stories: the case study's gain (A → B) and the challenge's outcome (C against
// B), each under the race's own draw rule: a gap within single-run noise reads "≈ same", never a win.
// The overview keeps the mobile home/product comparison; the disclosure covers all page/device
// cells. Censored medians are lower bounds, and each view reports its actual race count.

const LANES: LaneId[] = ["a", "b", "c"];
const BAR: Record<LaneId, string> = { a: styles.barA, b: styles.barB, c: styles.barC };
const KEY: Record<LaneId, string> = { a: styles.keyA, b: styles.keyB, c: styles.keyC };
const label = (lane: LaneId) => RACE_PRESETS[LANE_PRESETS[lane]].label;
const CAP_S = Math.round(RESULTS_CAP_MS / 100) / 10;
const PAGES: { id: RacePageId; label: string }[] = [
  { id: "home", label: "Home page" },
  { id: "catalogue", label: "Pump catalogue" },
  { id: "model", label: "Product page" },
];
const DEVICES: { id: RaceProfile; label: string }[] = [
  { id: "mobile", label: "Mobile" },
  { id: "desktop", label: "Desktop" },
];
const raceCount = (cell: ResultCell) => `${cell.races} three-lane ${cell.races === 1 ? "race" : "races"}`;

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
  const raw = Object.fromEntries(LANES.map((lane) => [lane, medianOf(cell, lane, spec.key)])) as Partial<Record<LaneId, number | null>>;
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

const home = resultCell("home", "mobile");
const model = resultCell("model", "mobile");
const overview = [
  { id: "product", title: "Product page", cell: model, note: "A pump model's page, opened cold: its large product render is the main content.", rows: [
    row("model", model, { key: "lcp", label: "Product photo on screen", sub: "Largest contentful paint", unit: "s", hero: true }),
  ] },
  { id: "home", title: "Home page", cell: home, note: "The first page a visitor opens, cold.", rows: [
    row("home", home, { key: "lcp", label: "Main content on screen", sub: "Largest contentful paint", unit: "s", hero: true }),
  ] },
].map((group) => ({ ...group, rows: group.rows.filter((item): item is Row => item !== null) })).filter((group) => group.rows.length > 0);

const hasResults = PAGES.some((page) => DEVICES.some((device) => resultCell(page.id, device.id)));
const anyCapped = overview.some((group) => group.rows.some((r) => Object.values(r.values).some((v) => v?.capped)));
const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

type DetailMetric = { key: string; label: string; unit: "ms" | "KB" | "" };
const DETAIL_GROUPS: { label: string; metrics: DetailMetric[] }[] = [
  { label: "First visit · cold load", metrics: [
    { key: "lcp", label: "Main content on screen (LCP)", unit: "ms" },
    { key: "load", label: "Page fully loaded", unit: "ms" },
    { key: "tbt", label: "Page frozen while loading (TBT)", unit: "ms" },
    { key: "fullPageKb", label: "Full page weight", unit: "KB" },
    { key: "totalKb", label: "Data downloaded during the timed load", unit: "KB" },
    { key: "imageKb", label: "Images downloaded", unit: "KB" },
    { key: "jsKb", label: "JavaScript downloaded", unit: "KB" },
  ] },
  { label: "Return visit · cache on", metrics: [
    { key: "repeatLcp", label: "Main content on screen again (LCP)", unit: "ms" },
    { key: "repeatKb", label: "Data downloaded again", unit: "KB" },
    { key: "repeatRequests", label: "Network requests", unit: "" },
  ] },
  ...[
    { key: "pumps", label: "Tap → pump catalogue" },
    { key: "hr40-5rz", label: "Tap → HR40-5RZ product" },
    { key: "hr21-4zr", label: "Tap → HR21-4ZR product" },
  ].map((tap) => ({ label: tap.label, metrics: [
    { key: `tap:${tap.key}:content`, label: "Heading on screen", unit: "ms" },
    { key: `tap:${tap.key}:image`, label: "Image on screen", unit: "ms" },
    { key: `tap:${tap.key}:kb`, label: "Data downloaded", unit: "KB" },
  ] satisfies DetailMetric[] })),
];
const detailNumber = new Intl.NumberFormat("en-CA", { maximumFractionDigits: 2 });

function DetailedMetrics() {
  const [page, setPage] = useState<RacePageId>("home");
  const [device, setDevice] = useState<RaceProfile>("mobile");
  const cell = resultCell(page, device);
  const selection = `${PAGES.find((item) => item.id === page)!.label} · ${DEVICES.find((item) => item.id === device)!.label}`;
  const groups = DETAIL_GROUPS.map((group) => ({
    ...group,
    metrics: group.metrics.filter((metric) => LANES.some((lane) => medianOf(cell, lane, metric.key) !== null)),
  })).filter((group) => group.metrics.length > 0);
  const capped = groups.some((group) => group.metrics.some((metric) => LANES.some((lane) =>
    medianOf(cell, lane, metric.key) !== null && censoredOf(cell, lane, metric.key),
  )));

  return (
    <div className={styles.detailContent}>
      <div className={styles.controls}>
        <label>Page
          <select value={page} onChange={(event) => setPage(event.target.value as RacePageId)} aria-controls="race-metrics-table">
            {PAGES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label>Device
          <select value={device} onChange={(event) => setDevice(event.target.value as RaceProfile)} aria-controls="race-metrics-table">
            {DEVICES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
      </div>
      <p className={styles.selection} role="status">
        {selection}{cell && <> · Medians of {raceCount(cell)}</>}
      </p>
      <div id="race-metrics-table">
        {groups.length ? (
          <>
            <div className={styles.tableScroll} role="region" aria-label={`${selection} metrics`} tabIndex={0}>
              <table className={styles.metricsTable}>
                <caption className={styles.sr}>{selection} · Medians of {raceCount(cell!)}</caption>
                <thead><tr>
                  <th scope="col">Metric</th>
                  {LANES.map((lane) => <th key={lane} scope="col">{lane.toUpperCase()} · {label(lane)}</th>)}
                </tr></thead>
                {groups.map((group) => (
                  <tbody key={group.label}>
                    <tr className={styles.metricSection}><th scope="rowgroup" colSpan={4}>{group.label}</th></tr>
                    {group.metrics.map((metric) => (
                      <tr key={metric.key}>
                        <th scope="row">{metric.label}</th>
                        {LANES.map((lane) => {
                          const value = medianOf(cell, lane, metric.key);
                          return <td key={lane}>{value === null ? <span aria-label="Not measured">—</span> : <>
                            {censoredOf(cell, lane, metric.key) && "> "}{detailNumber.format(value)}{metric.unit && ` ${metric.unit}`}
                          </>}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
            <p className={styles.tableNote}>
              {capped && <>&ldquo;&gt;&rdquo; marks a lower bound where measurement stopped at the cut-off. </>}
              &ldquo;—&rdquo; means not measured. Only recorded metrics are shown.
            </p>
          </>
        ) : <p className={styles.tableNote}>No published measurements for this page and device yet.</p>}
      </div>
    </div>
  );
}

export function RaceResults() {
  return (
    <section id="race-results" className={styles.results} aria-labelledby="race-results-title" tabIndex={-1}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.top}>
        <div>
          <p className={styles.kicker}><i aria-hidden="true" />Overview · phone on slow 4G</p>
          <h2 id="race-results-title" className={styles.title}>
            Three builds, same pages.<br /><span>{hasResults ? "Medians of the same three-lane races." : "Medians are being recorded."}</span>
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

      {hasResults ? (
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
          <details className={styles.details}>
            <summary>Detailed race metrics <ChevronDown size={18} aria-hidden="true" /></summary>
            <DetailedMetrics />
          </details>
        </div>
      ) : (
        // No three-lane medians yet (the snapshots are re-measured after each re-freeze): say so, never fail.
        <p className={styles.pending} role="status">
          The frozen builds are being re-measured in repeated three-lane races. No numbers are shown here until the medians are
          in; the live race above already runs all three.
        </p>
      )}

      {hasResults && (
        <footer className={styles.foot}>
          <ul className={styles.facts}>
            <li>Medians from the same cloud Chrome as the race above. Each page and device shows its own race count.</li>
            <li>&ldquo;≈&rdquo; means the gap is within what two runs of the same build differ by: the race calls it a draw.</li>
          </ul>
        </footer>
      )}
    </section>
  );
}

/** One page's rows. They replay the race once the group scrolls into view: every bar grows at the
 *  same speed, so the shorter ones stop early and the verdicts land when the slowest finishes. */
function Group({ id, title, note, rows, cell }: { id: string; title: string; note: string; rows: Row[]; cell: ResultCell | null }) {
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
      <h3 id={`race-results-${id}`} className={styles.groupTitle}>{title}<small>{note}</small>
        {cell && <small className={styles.groupCount}>Mobile · Medians of {raceCount(cell)}</small>}
      </h3>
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
