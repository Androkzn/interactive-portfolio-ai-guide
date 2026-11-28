import { ArrowUp, Layers, ListChecks, Microscope, Stethoscope, Timer } from "lucide-react";
import { ALSO_FIXED, CACHING, CONTEXT, DIAGNOSIS, RESULT_TABLE, SECOND_ORDER, type Figure, type PairResult } from "@/lib/site-race/case-study";
import { PairTable } from "./pair-table";
import { RenderDelay } from "./render-delay";
import { Sources } from "./sources";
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
 * the repo's own reports (lib/site-race/case-study.ts); `live` is the race's A vs B medians, when
 * the race engine provides them.
 */
export function CaseStudy({ live }: { live: PairResult | null }) {
  return (
    <section className={styles.section} id="case-study" aria-labelledby="case-study-title">
      <p className={styles.eyebrow}><Microscope size={14} aria-hidden="true" /> Case study · lane A → lane B</p>
      <h2 id="case-study-title">Astro is fast by default. This site took 16 seconds to show its main photo on a phone.</h2>
      <p className={styles.lede}>{CONTEXT}</p>

      <div className={styles.block}>
        <h3 className={styles.subhead}><Stethoscope size={18} aria-hidden="true" /> Diagnosis before any fix</h3>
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
      </div>

      <RenderDelay />

      <article className={styles.chapter} aria-labelledby="second-order-title">
        <p className={styles.featureKicker}><Timer size={14} aria-hidden="true" /> Round 2</p>
        <h3 id="second-order-title">{SECOND_ORDER.title}</h3>
        <p className={styles.chapterLede}>{SECOND_ORDER.body}</p>
        <ol className={styles.found}>
          {SECOND_ORDER.found.map(({ title, body, figure }) => (
            <li key={title}>
              <h4>{title}</h4>
              <p>{body}</p>
              <Stat figure={figure} />
            </li>
          ))}
        </ol>
        <p className={styles.outcome}><b>{SECOND_ORDER.result.value}</b> {SECOND_ORDER.result.label}</p>
        <Sources ids={SECOND_ORDER.sources} />
      </article>

      <article className={styles.chapter} aria-labelledby="caching-title">
        <p className={styles.featureKicker}><Layers size={14} aria-hidden="true" /> Caching</p>
        <h3 id="caching-title">{CACHING.title}</h3>
        <p className={styles.chapterLede}><b className={styles.inlineFigure}>{CACHING.symptom.value}</b> {CACHING.symptom.label}.</p>
        <ol className={styles.found}>
          {CACHING.points.map(({ title, body }) => (
            <li key={title}><h4>{title}</h4><p>{body}</p></li>
          ))}
        </ol>
        <p className={styles.outcome}><b>{CACHING.result.value}</b> {CACHING.result.label}</p>
        <p className={styles.note}>{CACHING.note}</p>
        <Sources ids={CACHING.sources} />
      </article>

      <article className={styles.chapter} aria-labelledby="also-fixed-title">
        <p className={styles.featureKicker}><ListChecks size={14} aria-hidden="true" /> Also fixed</p>
        <h3 id="also-fixed-title">The rest of the list</h3>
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
        <Sources ids={ALSO_FIXED.flatMap((item) => [...item.sources, item.figure.source])} />
      </article>

      <div className={styles.block}>
        <h3 className={styles.subhead}>Before and after, mobile</h3>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption>Lighthouse mobile preset: emulated Moto G Power, slow 4G · before → after</caption>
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
        <Sources ids={RESULT_TABLE.sources} />
      </div>

      <div className={styles.block}>
        <h3 className={styles.subhead}>The same comparison, live: lane A against lane B</h3>
        {live ? (
          <PairTable result={live} caption="Lane A against lane B in the race" />
        ) : (
          <p className={styles.pending}>The race&apos;s medians for lane A against lane B are not published yet. Until they are, the lab numbers above are the record.</p>
        )}
        <p className={styles.jump}><a href="#race"><ArrowUp size={15} aria-hidden="true" /> Watch A and B in the race</a></p>
      </div>
    </section>
  );
}
