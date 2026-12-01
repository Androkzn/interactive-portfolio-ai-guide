import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, GitCompareArrows } from "lucide-react";
import { PauseOffscreen } from "@/components/pause-offscreen";
import { automatedTestRuns } from "@/lib/ionic-comparison/content";
import { carried, effort, ionicPhases, LINKS, rewritten } from "@/lib/stack-compare/data";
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

export function StackCompareTeaser() {
  // The Ionic lane on the year axis: about a day of a year is a sliver; drawn at its true width with a 4px floor.
  const ionicWidth = `${((effort.ionic.hours / 24) / 365) * 100}%`;
  return (
    <section className={styles.section} id="stack-compare" aria-labelledby="stack-compare-heading">
      <div className={`workspace-section-heading ${styles.sectionHeading}`}>
        <div className="section-eyebrow"><GitCompareArrows size={14} aria-hidden="true" />My work</div>
        <h2 id="stack-compare-heading">One product, <em>two stacks.</em></h2>
        <p className="workspace-heading-note">I rebuilt my React Native budgeting app with Ionic and Angular for the client and Spring Boot for the API.</p>
      </div>

      <div className={styles.card}>
        <div className={styles.copy}>
          <div className={styles.kicker}><GitCompareArrows size={15} />Stack migration lab <span>React Native · Ionic 8</span></div>
          <div className={styles.question}>
            <span className={styles.logos}><ReactMark /><IonicMark /></span>
            <span><small>The approach</small><strong>Spec-driven development (SDD)</strong></span>
          </div>
          <h3 id="stack-compare-title">I rebuilt Symply Budget <em>in about 20 hours.</em></h3>
          <p>
            I use the same approach even on a stack I know less well. I define what the app must do, choose the
            architecture, and give AI agents focused tasks. I then check their work against shared acceptance criteria
            for the behavior users depend on, from offline budgeting to encrypted sync.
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

        <div className={styles.visual} aria-label="Development timeline and automated test results">
          <PauseOffscreen />
          <div className={styles.visualHead}><span>Migration snapshot · Dec 1, 2026</span><span className={styles.chip}>RN · Ionic</span></div>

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
            <div className={styles.panelTitle}>Recorded client and backend test pass rate</div>
            <div className={styles.scoreboard}>
              {automatedTestRuns.map(({ stack, suites }) => {
                const passed = suites.reduce((sum, suite) => sum + suite.passed, 0);
                const total = suites.reduce((sum, suite) => sum + suite.total, 0);

                return (
                  <div key={stack} className={passed === total ? styles.scorePassed : undefined}>
                    <span>{stack}</span>
                    <strong>{Math.floor((passed / total) * 100)}%</strong>
                    <small>{passed.toLocaleString("en-US")} / {total.toLocaleString("en-US")} passed</small>
                  </div>
                );
              })}
            </div>
            <p className={styles.acceptanceNote}>
              A 100% functional match requires passing all 29 shared acceptance cases on both stacks. The case study tracks
              the remaining device and provider checks.
            </p>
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
        </div>
      </div>
    </section>
  );
}
