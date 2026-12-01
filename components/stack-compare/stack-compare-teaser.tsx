import Link from "next/link";
import { ArrowUpRight, ClipboardCheck, FileText, GitCompareArrows, Layers } from "lucide-react";
import { automatedTestRuns } from "@/lib/ionic-comparison/content";
import { effort, LINKS } from "@/lib/stack-compare/data";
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

export function StackCompareTeaser() {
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
          <h3 id="stack-compare-title">One product spec guided <em>the Symply Budget rebuild.</em></h3>
          <p>
            I wanted to see whether a shared product specification could guide AI agents through a rebuild on a stack
            I knew less well. I documented the app’s expected behavior, chose the architecture, and gave the agents
            focused tasks. They built the Ionic client and Spring Boot API in parallel. I reviewed the build against
            shared acceptance cases for features like offline budgeting and encrypted sync.
          </p>
          <p>
            The original React Native app represents an estimated {effort.rn.days}+ eight-hour workdays. Using that app
            as a reference, the agents reached a working Ionic build in about {effort.ionic.hours} hours of elapsed time.
          </p>
          <Link className={styles.proof} href={`${LINKS.caseStudy}#acceptance-cases`}>
            <b>29 acceptance cases</b>
            <small>See what both apps must prove, from accurate balances to offline sync and Apple Watch updates.</small>
          </Link>
          <div className={styles.ctas}>
            <Link className={styles.cta} href={LINKS.caseStudy}>See how the migration worked <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <span className={styles.ghosts}>
              <a className={styles.ghost} href={LINKS.ionic} target="_blank" rel="noreferrer"><IonicMark decorative />Open the Ionic app <ArrowUpRight size={14} aria-hidden="true" /></a>
              <a className={styles.ghost} href={LINKS.rn} target="_blank" rel="noreferrer"><ReactMark decorative />Open the RN app <ArrowUpRight size={14} aria-hidden="true" /></a>
            </span>
          </div>
        </div>

        <section className={styles.visual} aria-label="Migration workflow and test results">
          <div className={styles.panel}>
            <h4 className={styles.panelTitle}>How the spec guided the rebuild</h4>
            <ol className={styles.workflow} role="list">
              <li>
                <FileText aria-hidden="true" />
                <div>
                  <h5>Define the behavior</h5>
                  <p>37 requirements covered budget rules, offline use, and what the server could store.</p>
                </div>
              </li>
              <li>
                <Layers aria-hidden="true" />
                <div>
                  <h5>Build in parallel</h5>
                  <p>Agents built the Ionic client and implemented the Spring Boot API against an OpenAPI contract.</p>
                </div>
              </li>
              <li>
                <ClipboardCheck aria-hidden="true" />
                <div>
                  <h5>Check the same scenarios</h5>
                  <p>One shared case checks that you can add an expense and see totals update after an offline restart.</p>
                </div>
              </li>
            </ol>
          </div>

          <div className={styles.panel}>
            <h4 className={styles.panelTitle}>Recorded automated tests</h4>
            <div className={styles.scoreboard}>
              {automatedTestRuns.map(({ stack, suites }) => {
                const passed = suites.reduce((sum, suite) => sum + suite.passed, 0);
                const total = suites.reduce((sum, suite) => sum + suite.total, 0);

                return (
                  <div key={stack} className={passed === total ? styles.scorePassed : undefined}>
                    <span>{stack}</span>
                    <strong>{passed.toLocaleString("en-US")}</strong>
                    <small>of {total.toLocaleString("en-US")} tests passed</small>
                  </div>
                );
              })}
            </div>
            <p className={styles.acceptanceNote}>
              Device and third-party provider acceptance checks are still pending.
            </p>
          </div>
        </section>
      </div>
    </section>
  );
}
