import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, GitCompareArrows } from "lucide-react";
import { PauseOffscreen } from "@/components/pause-offscreen";
import { carried, effort, ionicPhases, LINKS, loop, rewritten, scopeCaveat, type LoopRow } from "@/lib/stack-compare/data";
import styles from "./stack-compare.module.css";

/** `decorative` hides a mark from assistive tech where the text beside it already names the stack. */
function ReactMark({ decorative = false }: { decorative?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "React Native" })}>
      <circle cx="24" cy="24" r="23" fill="#2a1d16" />
      <g fill="none" stroke="#ff8a4c" strokeWidth="1.8">
        <ellipse cx="24" cy="24" rx="15" ry="5.8" />
        <ellipse cx="24" cy="24" rx="15" ry="5.8" transform="rotate(60 24 24)" />
        <ellipse cx="24" cy="24" rx="15" ry="5.8" transform="rotate(120 24 24)" />
      </g>
      <circle cx="24" cy="24" r="2.6" fill="#ff8a4c" />
    </svg>
  );
}

function IonicMark({ decorative = false }: { decorative?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "Ionic" })}>
      <circle cx="24" cy="24" r="23" fill="#231f3a" />
      <circle cx="24" cy="24" r="12.5" fill="none" stroke="#b9aeff" strokeWidth="3.4" />
      <circle cx="24" cy="24" r="5.6" fill="#b9aeff" />
      <circle cx="33.5" cy="14.5" r="3" fill="#b9aeff" />
    </svg>
  );
}

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

function format(row: LoopRow, value: number): string {
  if (!value) return "measuring";
  if (row.unit === "kB") return value >= 1000 ? `${(value / 1024).toFixed(1)} MB` : `${value} kB`;
  if (row.unit === "kloc") return `${Math.round(value)}k`;
  if (row.unit === "n") return String(value);
  if (value >= 120) return `${(value / 60).toFixed(1)} min`;
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} s`;
}

/** Bars share one scale per row (the slower side is full width), so every row reads as a ratio. */
function LoopBars({ row }: { row: LoopRow }) {
  const max = Math.max(row.rn, row.ionic) || 1;
  const w = (v: number) => `${v ? Math.max(1.5, (v / max) * 100) : 0}%`;
  const pending = !row.rn || !row.ionic;
  return (
    <div className={styles.bars}>
      <div className={`${styles.bar} ${styles.bRn}${pending ? ` ${styles.pending}` : ""}`}><div><i style={{ "--w": w(row.rn) } as CSSProperties} /></div><b>{format(row, row.rn)}</b></div>
      <div className={`${styles.bar} ${styles.bIonic}${pending ? ` ${styles.pending}` : ""}`}><div><i style={{ "--w": w(row.ionic) } as CSSProperties} /></div><b>{format(row, row.ionic)}</b></div>
    </div>
  );
}

export function StackCompareTeaser() {
  // The Ionic lane on the year axis: about a day of a year is a sliver; drawn at its true width with a 4px floor.
  const ionicWidth = `${((effort.ionic.hours / 24) / 365) * 100}%`;
  return (
    <section className={styles.section} id="stack-compare" aria-labelledby="stack-compare-heading">
      <div className={`workspace-section-heading ${styles.sectionHeading}`}>
        <div className="section-eyebrow"><GitCompareArrows size={14} aria-hidden="true" />My work</div>
        <h2 id="stack-compare-heading">One product, <em>two stacks.</em></h2>
        <p className="workspace-heading-note">I used the working React Native app to define what Symply Budget must do, then used that specification to guide a second implementation in Ionic, Angular and Spring Boot.</p>
      </div>

      <div className={styles.card}>
        <div className={styles.copy}>
          <div className={styles.kicker}><GitCompareArrows size={15} />Stack migration lab <span>React Native · Ionic 8</span></div>
          <div className={styles.question}>
            <span className={styles.logos}><ReactMark /><IonicMark /></span>
            <span><small>The approach</small><strong>Spec-driven development (SDD)</strong></span>
          </div>
          <h3 id="stack-compare-title">Could AI rebuild a budgeting app <em>and get the balances right?</em></h3>
          <p>
            I used one product spec to guide AI agents from a working React Native app to a working Ionic build in about
            20 hours. Start with a $100 transfer. Both balances should change, while spending and income totals should
            stay the same. It’s one of the checks that React Native, Ionic and a future Flutter app can all share.
          </p>
          <div className={styles.proof}>
            <span className={styles.proofRn}><b>{effort.rn.days}+ days</b><small>React Native: {effort.rn.hoursRange[0]}+ hands-on hours, 8-hour days</small></span>
            <span className={styles.proofIonic}><b>~{effort.ionic.hours} hours</b><small>Elapsed time to the working Ionic build</small></span>
            <Link className={styles.proofLoop} href={`${LINKS.caseStudy}#acceptance-cases`}>
              <b>29 acceptance cases</b>
              <small>See what both apps must prove, from accurate balances to offline sync and Apple Watch updates.</small>
            </Link>
          </div>
          <div className={styles.ctas}>
            <Link className={styles.cta} href={LINKS.caseStudy}>See how the migration worked <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <span className={styles.ghosts}>
              <a className={styles.ghost} href={LINKS.ionic} target="_blank" rel="noreferrer"><IonicMark decorative />Open the Ionic app <ArrowUpRight size={14} aria-hidden="true" /></a>
              <a className={styles.ghost} href={LINKS.rn} target="_blank" rel="noreferrer"><ReactMark decorative />Open the RN app <ArrowUpRight size={14} aria-hidden="true" /></a>
            </span>
          </div>
        </div>

        <div className={styles.visual} aria-label="React Native and Ionic compared: development time and what each web build ships">
          <PauseOffscreen />
          <div className={styles.visualHead}><span>Repository and build snapshot · Dec 1, 2026</span><span className={styles.chip}>RN · Ionic</span></div>

          <div className={styles.scoreboard}>
            <div className={styles.scoreRn}><span>Original product development</span><strong>{effort.rn.days}+ days</strong><small>Estimated effort from {effort.rn.sessions} work sessions</small></div>
            <div className={styles.scoreIonic}><span>Ionic implementation</span><strong>~{effort.ionic.hours} hours</strong><small>Elapsed time with agents working in parallel</small></div>
          </div>

          <div className={styles.panel}>
            <div className={styles.panelTitle}><span>Development timeline, 2026</span></div>
            <div className={styles.months} aria-hidden="true">{MONTHS.map((m, i) => <span key={i}>{m}</span>)}</div>
            <div className={styles.lane}><span>RN</span><div className={styles.track}><i className={styles.barRn} style={{ "--w": "91.5%" } as CSSProperties} /></div></div>
            <div className={styles.lane}><span>Ionic</span><div className={styles.track}><i className={styles.barIonic} style={{ "--w": ionicWidth, marginLeft: "91%" } as CSSProperties} /></div></div>
            <div className={styles.zoom} aria-label="Where the Ionic hours went">
              {ionicPhases.map((p, i) => <span key={p.label} title={p.detail} style={{ "--i": i } as CSSProperties}>{p.label}</span>)}
            </div>
          </div>

          <div className={styles.panel}>
            <div className={styles.panelTitle}><span>Measured on the same machine</span></div>
            {loop.map((row) => (
              <div key={row.label} className={styles.loopRow}>
                <div className={styles.loopLabel}>{row.label}<small>{row.detail}</small></div>
                <LoopBars row={row} />
              </div>
            ))}
            <div className={styles.legend}><span><i style={{ background: "#ff8a4c" }} />React Native</span><span><i style={{ background: "#b9aeff" }} />Ionic</span></div>
          </div>

          <div className={styles.split}>
            <div className={styles.panel}>
              <div className={styles.panelTitle}><span>Shared delivery contract</span></div>
              <div className={`${styles.tags} ${styles.tagsKept}`}>{carried.map((t) => <span key={t}>{t}</span>)}</div>
            </div>
            <div className={styles.panel}>
              <div className={styles.panelTitle}><span>Independently implemented</span></div>
              <div className={styles.tags}>{rewritten.map((t) => <span key={t}>{t}</span>)}</div>
            </div>
          </div>
          <p className={styles.caveat}>{scopeCaveat}</p>
        </div>
      </div>
    </section>
  );
}
