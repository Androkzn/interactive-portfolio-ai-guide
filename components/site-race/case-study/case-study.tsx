import { Layers, Microscope, Timer } from "lucide-react";
import { ALSO_FIXED, CACHING, CONTEXT, DIAGNOSIS, RESULT_TABLE, SECOND_ORDER, type Figure } from "@/lib/site-race/case-study";
import { Disclosure } from "./disclosure";
import { LabHeadlineMetrics } from "./lab-intro";
import { RenderDelay } from "./render-delay";
import styles from "./case-study.module.css";

/** Before → after in the table: green only when it improved (a higher score, a shorter time). */
function Change({ before, after, higherIsBetter }: { before: string; after: string; higherIsBetter: boolean }) {
  const [b, a] = [before, after].map((v) => Number.parseFloat(v));
  const improved = higherIsBetter ? a > b : a < b;
  return (
    <>
      <span className={styles.before}>{before}</span> <span aria-label="to">→</span>{" "}
      <b className={improved ? undefined : styles.notImproved}>{after}</b>{!improved && <span className="sr-only"> (not improved)</span>}
    </>
  );
}

function Stat({ figure }: { figure: Figure }) {
  return <p className={styles.stat}><b>{figure.value}</b> <span>{figure.label}</span></p>;
}

/**
 * Case study, lane A → lane B: the Astro site as shipped, then diagnosed and fixed. Lab numbers are
 * the repo's own reports (lib/site-race/case-study.ts). The race medians are presented once, above.
 */
export function CaseStudy() {
  return (
    <section className={styles.section} id="case-study" aria-labelledby="case-study-title" tabIndex={-1}>
      <p className={styles.eyebrow}><Microscope size={14} aria-hidden="true" /> Challenge 1 · Diagnose + optimize · A → B</p>
      <h2 id="case-study-title">Astro shipped little client JavaScript. The product was still slow.</h2>
      <p className={styles.lede}>{CONTEXT}</p>
      <LabHeadlineMetrics />

      <Disclosure label="Diagnosis before any fix">
        <ol className={styles.diagnosis}>
          {DIAGNOSIS.map(({ title, body }, index) => (
            <li key={title}>
              <span className={styles.stepNo} aria-hidden="true">{index + 1}</span>
              <div>
                <p className={styles.stepTitle}>{title}</p>
                <p className={styles.stepBody}>{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Disclosure>

      <RenderDelay />

      <article className={styles.chapter} aria-labelledby="second-order-title">
        <p className={styles.featureKicker}><Timer size={14} aria-hidden="true" /> Round 2</p>
        <h3 id="second-order-title">{SECOND_ORDER.title}</h3>
        <p className={styles.chapterLede}>{SECOND_ORDER.body}</p>
        <p className={styles.outcome}><b>{SECOND_ORDER.result.value}</b> {SECOND_ORDER.result.label}</p>
        <Disclosure label="What changed in round 2">
          <ol className={styles.found}>
            {SECOND_ORDER.found.map(({ title, body, figure }) => (
              <li key={title}>
                <h4>{title}</h4>
                <p>{body}</p>
                <Stat figure={figure} />
              </li>
            ))}
          </ol>
        </Disclosure>
      </article>

      <article className={styles.chapter} aria-labelledby="caching-title">
        <p className={styles.featureKicker}><Layers size={14} aria-hidden="true" /> Caching</p>
        <h3 id="caching-title">{CACHING.title}</h3>
        <p className={styles.chapterLede}><b className={styles.inlineFigure}>{CACHING.symptom.value}</b> {CACHING.symptom.label}.</p>
        <p className={styles.outcome}><b>{CACHING.result.value}</b> {CACHING.result.label}</p>
        <Disclosure label="How image caching works">
          <ol className={styles.found}>
            {CACHING.points.map(({ title, body }) => (
              <li key={title}><h4>{title}</h4><p>{body}</p></li>
            ))}
          </ol>
          <p className={styles.note}>{CACHING.note}</p>
        </Disclosure>
      </article>

      <Disclosure label="Other performance fixes" id="also-fixed-title">
        <ul className={styles.also}>
          {ALSO_FIXED.map(({ title, body, figure }) => (
            <li key={title}>
              <div>
                <h4>{title}</h4>
                <p>{body}</p>
              </div>
              <Stat figure={figure} />
            </li>
          ))}
        </ul>
      </Disclosure>

      <Disclosure label="Before and after on mobile">
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption>Lighthouse 13.6 mobile preset · baseline: PageSpeed · final: local run</caption>
            <thead>
              <tr><th scope="col">Page</th><th scope="col">Score</th><th scope="col">LCP</th><th scope="col">FCP</th><th scope="col">Speed Index</th></tr>
            </thead>
            <tbody>
              {RESULT_TABLE.rows.map((row) => (
                <tr key={row.page}>
                  <th scope="row">{row.page}</th>
                  {[row.score, row.lcp, row.fcp, row.speedIndex].map(([before, after], i) => (
                    <td key={i}><Change before={before} after={after} higherIsBetter={i === 0} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.note}>{RESULT_TABLE.note}</p>
      </Disclosure>
    </section>
  );
}
