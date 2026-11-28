import type { LucideIcon } from "lucide-react";
import { ArrowUp, CircleCheck, CircleDashed, CircleX, Equal, Search, Swords } from "lucide-react";
import { CHALLENGE, challengeCosts, challengeVerdict, type PairMetric, type PairResult } from "@/lib/site-race/case-study";
import { PairTable } from "./pair-table";
import { Sources } from "./sources";
import styles from "./case-study.module.css";

const names = (metrics: PairMetric[]) => {
  const labels = metrics.map((m) => (m.label === "JavaScript" ? m.label : m.label.toLowerCase()));
  return labels.length < 2 ? labels.join("") : `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;
};

/**
 * The challenge, lane C against lane B: the Next.js rebuild must be no slower than the optimized
 * Astro build. The verdict is read from `result` (the race's C vs B medians and per-metric outcomes);
 * without it the section says so and claims nothing.
 */
export function Challenge({ result }: { result: PairResult | null }) {
  const verdict = challengeVerdict(result);
  const view: { tone: string; icon: LucideIcon; badge: string; title: string; body: string } =
    verdict.state === "pending"
      ? {
          tone: styles.verdictPending, icon: CircleDashed, badge: "Pending", title: "No verdict yet",
          body: "The race has no medians for lane C against lane B yet. Until it does, this page makes no claim either way.",
        }
      : verdict.state === "ahead"
        ? {
            tone: styles.verdictMet, icon: CircleCheck, badge: "Met", title: "Next.js is no slower, and faster on some metrics",
            body: `C is within the draw margin of B or better on every timing, and faster on ${names(verdict.better)}.`,
          }
        : verdict.state === "level"
          ? {
              tone: styles.verdictLevel, icon: Equal, badge: "Met · draw", title: "Next.js keeps up, no more",
              body: "C is within the draw margin of B on every timing. That meets the rule; it is not a win.",
            }
          : {
              tone: styles.verdictBehind, icon: CircleX, badge: "Not met", title: "Next.js is slower than the optimized Astro build",
              body: `C is slower than B on ${names(verdict.worse)}. The rebuild is not done: the next step is performance work on C, measured the same way, until this verdict changes.`,
            };
  const costs = verdict.state === "pending" ? [] : challengeCosts(result);
  const Icon = view.icon;
  const work = CHALLENGE.work;

  return (
    <section className={styles.section} id="challenge" aria-labelledby="challenge-title">
      <p className={styles.eyebrow}><Swords size={14} aria-hidden="true" /> The challenge · lane C against lane B</p>
      <h2 id="challenge-title">Now Next.js has to keep up with the optimized Astro build.</h2>
      <p className={styles.lede}>{CHALLENGE.lede}</p>

      <div className={styles.challengeGrid}>
        <div className={styles.panel}>
          <h3>The rule</h3>
          <p className={styles.rule}>{CHALLENGE.rule}</p>
          <ul className={styles.terms}>
            {CHALLENGE.terms.map((term) => <li key={term}>{term}</li>)}
          </ul>
          <p className={styles.note}>{CHALLENGE.noSlower}</p>
        </div>

        <div className={`${styles.verdict} ${view.tone}`}>
          <p className={styles.verdictBadge}><Icon size={15} aria-hidden="true" /> {view.badge}</p>
          <h3>{view.title}</h3>
          <p>{view.body}</p>
          {costs.length > 0 && (
            <p>The price: more bytes on {names(costs)}, mostly the React and Next.js runtime. Shown below, not hidden, and not counted as time.</p>
          )}
          {result && verdict.state !== "pending" && (
            <p className={styles.verdictMeta}>Median of {result.races} {result.races === 1 ? "race" : "races"} · {result.page} · {result.profile}</p>
          )}
        </div>
      </div>

      <article className={styles.chapter} aria-labelledby="challenge-work-title">
        <p className={styles.featureKicker}><Search size={14} aria-hidden="true" /> Work on lane C</p>
        <h3 id="challenge-work-title">{work.title}</h3>
        <p className={styles.chapterLede}>{work.body}</p>
        <ol className={styles.found}>
          {work.found.map(({ title, body, figure }) => (
            <li key={title}>
              <h4>{title}</h4>
              <p>{body}</p>
              <p className={styles.stat}><b>{figure.value}</b> <span>{figure.label}</span></p>
            </li>
          ))}
        </ol>
        <p className={styles.note}>{work.also}</p>
        <Sources ids={work.sources} />
      </article>

      {result && result.metrics.length > 0 && (
        <div className={styles.block}>
          <PairTable result={result} caption="Lane B against lane C in the race" />
        </div>
      )}
      <p className={styles.jump}><a href="#race"><ArrowUp size={15} aria-hidden="true" /> Race C against B yourself</a></p>
    </section>
  );
}
