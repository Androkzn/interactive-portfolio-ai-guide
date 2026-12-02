import type { CSSProperties } from "react";
import Link from "next/link";
import { GitCompareArrows } from "lucide-react";
import { PauseOffscreen } from "@/components/pause-offscreen";
import { ionicAdditions, productScale } from "@/lib/ionic-comparison/content";
import { carried, effort, ionicPhases, LINKS } from "@/lib/stack-compare/data";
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
const RN_SLOT_VALUES = Array.from({ length: effort.rn.days }, (_, index) =>
  index + 1 === effort.rn.days ? `${effort.rn.days}+` : String(index + 1),
);

export function StackCompareTeaser() {
  const ionicWidth = `${((effort.ionic.hours / 24) / 365) * 100}%`;

  return (
    <section className={styles.section} id="stack-compare" aria-labelledby="stack-compare-heading">
      <div className={`workspace-section-heading ${styles.sectionHeading}`}>
        <div className="section-eyebrow"><GitCompareArrows size={14} aria-hidden="true" />My work</div>
        <h2 id="stack-compare-heading">One specification, <em>two implementations.</em></h2>
        <p className="workspace-heading-note">I reused a mature product contract to preserve 100% of Symply Budget’s UI and functionality in a live Ionic implementation completed in about 20 elapsed hours.</p>
      </div>

      <div className={styles.card}>
        <div className={styles.copy}>
          <div className={styles.kicker}><GitCompareArrows size={15} />Specification-driven delivery <span>React Native · Ionic 8</span></div>
          <div className={styles.question}>
            <span className={styles.logos}><ReactMark /><IonicMark /></span>
            <span><small>The approach</small><strong>Specification-driven development (SDD)</strong></span>
          </div>
          <h3 id="stack-compare-title">A rigorous specification and disciplined AI-assisted engineering made <em>100% parity verifiable.</em></h3>
          <p>
            Symply Budget already had 37 product requirements backed by explicit acceptance criteria and API, data and
            security contracts. Together, they defined exactly what the new Ionic and Angular client with a Spring Boot
            API had to preserve.
          </p>
          <p>
            AI agents accelerated implementation on a stack I knew less well. I chose the target architecture, set
            bounded tasks, and reviewed each result against the same product behavior. In about 20 elapsed hours, the
            result was a deployed second implementation with the same UI and product functionality. The Ionic build
            also added an installable PWA, enabled web and native delivery from one codebase, and made agent-assisted
            debugging faster through direct browser inspection.
          </p>
          <div className={styles.ctas}>
            <Link className={styles.cta} href={LINKS.caseStudy}>Explore the 20-hour spec-driven rebuild</Link>
            <div className={styles.appLinks}>
              <a className={styles.appCta} href={LINKS.ionic} target="_blank" rel="noreferrer">
                <IonicMark decorative />
                <span>Try the Ionic build</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <a className={styles.appCta} href={LINKS.rn} target="_blank" rel="noreferrer">
                <ReactMark decorative />
                <span>Open the original app</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
          </div>
        </div>

        <section className={styles.visual} aria-label="Implementation time, reused specification, added delivery options, and test results">
          <div className={`${styles.panel} ${styles.timeline}`}>
            <PauseOffscreen />
            <div className={`${styles.scoreboard} ${styles.timings}`}>
              <div className={styles.timingRn}>
                <span className={styles.timingLabel}><ReactMark decorative />React Native app</span>
                <strong className={styles.slotValue}>
                  <span className="sr-only">{effort.rn.days}+ days</span>
                  <span className={styles.slotDisplay} aria-hidden="true">
                    <span className={styles.slotViewport}>
                      <span className={styles.slotReel}>
                        {RN_SLOT_VALUES.map((value) => <span key={value}>{value}</span>)}
                      </span>
                    </span>
                    <span className={styles.slotUnit}>days</span>
                  </span>
                </strong>
                <small>Estimated eight-hour workdays</small>
              </div>
              <div className={styles.timingIonic}>
                <span className={styles.timingLabel}><IonicMark decorative />Ionic rebuild</span>
                <strong className={styles.ionicValue}>~{effort.ionic.hours} hours</strong>
                <small>Elapsed time to a deployed build</small>
              </div>
            </div>
            <div role="img" aria-label={`React Native: ${effort.rn.span}. Ionic: ${effort.ionic.span}.`}>
              <div className={styles.months} aria-hidden="true">
                {MONTHS.map((month, index) => <span key={index}>{month}</span>)}
              </div>
              <div className={styles.lane} aria-hidden="true">
                <span>RN</span>
                <div className={styles.track}><i className={styles.barRn} /></div>
              </div>
              <div className={styles.lane} aria-hidden="true">
                <span>Ionic</span>
                <div className={styles.track}><i className={styles.barIonic} style={{ "--w": ionicWidth } as CSSProperties} /></div>
              </div>
            </div>
            <ul className={styles.phases} role="list" aria-label="Ionic implementation phases">
              {ionicPhases.map((phase, index) => (
                <li key={phase.label} title={phase.detail} style={{ "--i": index } as CSSProperties}>{phase.label}</li>
              ))}
            </ul>
          </div>

          <div className={`${styles.panel} ${styles.parity}`}>
            <strong>100%</strong>
            <span>
              <b>UI + functional parity</b>
              <small>The same screens and product behavior were reproduced exactly within the defined migration scope.</small>
            </span>
          </div>

          <div className={`${styles.panel} ${styles.productScale}`}>
            <div className={styles.productScaleHead}>
              <h4>Product scale behind the parity</h4>
              <p>A mature offline-first financial product—not a prototype or a CRUD demo.</p>
            </div>
            <ul>
              {productScale.map((item) => (
                <li key={item.label}><b>{item.value}</b><span>{item.label}</span></li>
              ))}
            </ul>
          </div>

          <div className={styles.split}>
            <div className={styles.panel}>
              <h4 className={styles.panelTitle}>Preserved from the product contract</h4>
              <ul className={`${styles.tags} ${styles.tagsKept}`} role="list">
                {carried.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
            <div className={styles.panel}>
              <h4 className={styles.panelTitle}>What the new implementation added</h4>
              <ul className={styles.additions} role="list">
                {ionicAdditions.map((item) => (
                  <li key={item.title}><b>{item.title}</b><small>{item.detail}</small></li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
