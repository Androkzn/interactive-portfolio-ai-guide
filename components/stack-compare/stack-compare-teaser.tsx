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
  if (row.unit === "kloc") return `${Math.round(value)}k lines`;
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
  const download = loop.find((r) => r.unit === "kB");
  return (
    <section className={styles.section} id="stack-compare" aria-labelledby="stack-compare-heading">
      <div className={`workspace-section-heading ${styles.sectionHeading}`}>
        <div className="section-eyebrow"><GitCompareArrows size={14} aria-hidden="true" />My work</div>
        <h2 id="stack-compare-heading">One product, <em>two stacks.</em></h2>
        <p className="workspace-heading-note">Symply Budget shipped in React Native after months of product work. I rebuilt it in Ionic + Angular with a Spring Boot backend to measure what a rewrite really costs once the product is known.</p>
      </div>

      <div className={styles.card}>
        <div className={styles.copy}>
          <div className={styles.kicker}><GitCompareArrows size={15} />Stack migration lab <span>React Native · Ionic 8</span></div>
          <div className={styles.question}>
            <span className={styles.logos}><ReactMark /><IonicMark /></span>
            <span><small>The question</small><strong>What does a rewrite cost once the product exists?</strong></span>
          </div>
          <h3 id="stack-compare-title">{effort.rn.days}+ days to find the product. <span>~{effort.ionic.days} days to move it.</span> <em>The decisions were the expensive part.</em></h3>
          <p>
            The React Native build carried the expensive part: discovery, redesigns and debugging across {effort.rn.sessions} work
            sessions. The Ionic copy started from a working product, so its spec, data shapes, demo household and design were
            already decided. The rewrite was a translation, not an invention, and I measured where its time went.
          </p>
          <div className={styles.proof}>
            <span className={styles.proofRn}><b>{effort.rn.days}+ days</b><small>React Native: {effort.rn.hoursRange[0]}+ hands-on hours, 8-hour days</small></span>
            <span className={styles.proofIonic}><b>~{effort.ionic.days} days</b><small>Ionic copy: ~{effort.ionic.hours} h wall clock, AI agents in parallel</small></span>
            {download ? <span className={styles.proofLoop}><b>{format(download, download.ionic)} vs {format(download, download.rn)}</b><small>first web download (gzip)</small></span> : null}
          </div>
          <div className={styles.ctas}>
            <Link className={styles.cta} href={LINKS.caseStudy}>Compare them side by side <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <span className={styles.ghosts}>
              <a className={styles.ghost} href={LINKS.ionic} target="_blank" rel="noreferrer"><IonicMark decorative />Open the Ionic app <ArrowUpRight size={14} aria-hidden="true" /></a>
              <a className={styles.ghost} href={LINKS.rn} target="_blank" rel="noreferrer"><ReactMark decorative />Open the RN app <ArrowUpRight size={14} aria-hidden="true" /></a>
            </span>
          </div>
        </div>

        <div className={styles.visual} aria-label="React Native and Ionic compared: development time and what each web build ships">
          <PauseOffscreen />
          <div className={styles.visualHead}><span>Same machine · same commands · measured Dec 1, 2026</span><span className={styles.chip}>RN · Ionic</span></div>

          <div className={styles.scoreboard}>
            <div className={styles.scoreRn}><span>React Native · built</span><strong>{effort.rn.days}+ days</strong><small>Jan → Dec · {effort.rn.sessions} work sessions · 8-hour days</small></div>
            <div className={styles.scoreIonic}><span>Ionic · copied</span><strong>~{effort.ionic.days} days</strong><small>Nov 30 → Dec 1 · ~{effort.ionic.hours} h · AI agents</small></div>
          </div>

          <div className={styles.panel}>
            <div className={styles.panelTitle}><span>Time to a working app, 2026</span><b>to scale</b></div>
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
              <div className={styles.panelTitle}><span>Carried over unchanged</span></div>
              <div className={`${styles.tags} ${styles.tagsKept}`}>{carried.map((t) => <span key={t}>{t}</span>)}</div>
            </div>
            <div className={styles.panel}>
              <div className={styles.panelTitle}><span>Rewritten</span></div>
              <div className={styles.tags}>{rewritten.map((t) => <span key={t}>{t}</span>)}</div>
            </div>
          </div>
          <p className={styles.caveat}>{scopeCaveat}</p>
        </div>
      </div>
    </section>
  );
}
