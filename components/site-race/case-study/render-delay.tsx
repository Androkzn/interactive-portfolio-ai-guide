import type { CSSProperties } from "react";
import { Crosshair } from "lucide-react";
import { RENDER_DELAY } from "@/lib/site-race/case-study";
import { Sources } from "./sources";
import styles from "./case-study.module.css";

const { trace } = RENDER_DELAY;
/** The chart's time axis, ms: a little past the latest paint. */
const AXIS_MS = 700;
const pct = (ms: number) => `${(ms / AXIS_MS) * 100}%`;
const TICKS = [0, 100, 200, 300, 400, 500, 600, 700];

/**
 * The hero's timeline in the desktop trace, as two bars on one time axis: with the illustration's
 * layers loading (bytes in at 51 ms, painted at 673 ms) and with only those requests blocked
 * (painted at 155 ms). The trace did not record a load time for the blocked run, so that bar is
 * one segment.
 */
function TraceChart() {
  const delay = trace.painted - trace.loaded;
  return (
    <figure className={styles.trace}>
      <figcaption className={styles.traceCaption}>
        The proof: home hero in a desktop trace, ms from navigation start
      </figcaption>
      <div className={styles.traceRows}>
        <div className={styles.traceRow}>
          <p className={styles.traceLabel}>Layers loading <small>as shipped</small></p>
          <div className={styles.traceTrack} role="img" aria-label={`Hero bytes in at ${trace.loaded} ms, painted at ${trace.painted} ms: ${delay} ms of render delay.`}>
            <span className={`${styles.seg} ${styles.segLoad}`} style={{ width: pct(trace.loaded) }} />
            <span className={`${styles.seg} ${styles.segDelay}`} style={{ left: pct(trace.loaded), width: pct(delay) }}>
              <span className={styles.segText}><span className={styles.segWord}>render </span>delay {delay} ms</span>
            </span>
            <span className={styles.paint} style={{ left: pct(trace.painted) } as CSSProperties}><b>{trace.painted} ms</b></span>
          </div>
          <p className={styles.traceNote}>bytes in at {trace.loaded} ms</p>
        </div>
        <div className={styles.traceRow}>
          <p className={styles.traceLabel}>Layers blocked <small>nothing else changed</small></p>
          <div className={styles.traceTrack} role="img" aria-label={`Hero painted at ${trace.paintedWithoutLayers} ms.`}>
            <span className={`${styles.seg} ${styles.segFast}`} style={{ width: pct(trace.paintedWithoutLayers) }} />
            <span className={styles.paint} style={{ left: pct(trace.paintedWithoutLayers) } as CSSProperties}><b>{trace.paintedWithoutLayers} ms</b></span>
          </div>
        </div>
      </div>
      <div className={styles.axis} aria-hidden="true">
        {TICKS.map((t) => <span key={t} style={{ left: pct(t) }}>{t}</span>)}
      </div>
      <ul className={styles.legend} aria-hidden="true">
        <li><span className={styles.segLoad} /> downloading</li>
        <li><span className={styles.segDelay} /> arrived, not painted</li>
        <li><span className={styles.segFast} /> to paint</li>
      </ul>
    </figure>
  );
}

/**
 * The baseline LCP of the home page on mobile, split into its four phases as one stacked bar on a
 * shared ms scale: three thin slices for the bytes, one long slice for the render delay.
 */
function PhaseBar() {
  const { phases } = RENDER_DELAY;
  const total = phases.mobile.reduce((sum, p) => sum + p.ms, 0);
  const bytesIn = total - phases.mobile[3].ms;
  const summary = phases.mobile.map((p) => `${p.label} ${p.ms.toLocaleString("en-US")} ms`).join(", ");
  return (
    <figure className={styles.phases}>
      <figcaption className={styles.traceCaption}>Baseline home page, mobile: LCP by phase</figcaption>
      <div className={styles.phaseTrack} role="img" aria-label={`${summary}. Bytes in after ${bytesIn} ms.`}>
        {phases.mobile.map((p) => (
          <span key={p.key} className={`${styles.phaseSeg} ${styles[`phase_${p.key}`]}`} style={{ flexGrow: p.ms }} />
        ))}
        <span className={styles.phaseMark} style={{ left: `${(bytesIn / total) * 100}%` }}><b>bytes in · {bytesIn} ms</b></span>
      </div>
      <dl className={styles.phaseList}>
        {phases.mobile.map((p) => (
          <div key={p.key} className={p.key === "renderDelay" ? styles.phaseHot : undefined}>
            <dt><span className={`${styles.phaseKey} ${styles[`phase_${p.key}`]}`} aria-hidden="true" />{p.label}</dt>
            <dd>{p.ms.toLocaleString("en-US")} ms</dd>
          </div>
        ))}
      </dl>
      <p className={styles.phaseNote}>{phases.note}</p>
    </figure>
  );
}

/** The centrepiece of the case study: the hero photo's element render delay. */
export function RenderDelay() {
  const { hints } = RENDER_DELAY;
  return (
    <article className={styles.feature} aria-labelledby="render-delay-title">
      <p className={styles.featureKicker}><Crosshair size={14} aria-hidden="true" /> The main finding</p>
      <h3 id="render-delay-title">{RENDER_DELAY.title}</h3>

      {/* Two beats, each text beside its own figure: the hints and the LCP phases, then the cause and the trace. */}
      <div className={styles.featureGrid}>
        <div className={styles.featureText}>
          <p>{hints.intro}</p>
          <ul className={styles.hints}>
            {hints.items.map((f) => <li key={f.label}><b>{f.value}</b> {f.label}</li>)}
          </ul>
          <p>{hints.outro}</p>
        </div>
        <PhaseBar />
        <div className={styles.featureText}>
          <p>{RENDER_DELAY.cause}</p>
          <p>{RENDER_DELAY.proof}</p>
        </div>
        <TraceChart />
      </div>

      <div className={styles.featureFix}>
        <div>
          <h4>Fix</h4>
          <ul className={styles.ticks}>{RENDER_DELAY.fix.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
        <div>
          <h4>Result</h4>
          <div className={styles.results}>
            {RENDER_DELAY.result.map((f) => <p key={f.label} className={styles.stat}><b>{f.value}</b> <span>{f.label}</span></p>)}
          </div>
        </div>
      </div>
      <Sources ids={RENDER_DELAY.sources} />
    </article>
  );
}
