import type { LucideIcon } from "lucide-react";
import { CircleCheck, CircleDashed, CircleX, Equal, Search, Swords } from "lucide-react";
import { CHALLENGE, challengeCosts, challengeVerdict, formatMetric, type PairMetric, type PairResult } from "@/lib/site-race/case-study";
import { Disclosure } from "./disclosure";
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
          body: "The published home/mobile gate does not yet have a complete recorded result. Until all five timings are available, this page makes no verdict.",
        }
      : verdict.state === "ahead"
        ? {
            tone: styles.verdictMet, icon: CircleCheck, badge: "Home/mobile gate met", title: "The rebuild met the published performance gate",
            body: `On home/mobile, C is within the draw margin of B or better on every published gate timing, and faster on ${names(verdict.better)}.`,
          }
        : verdict.state === "level"
          ? {
              tone: styles.verdictLevel, icon: Equal, badge: "Home/mobile gate met · draw", title: "The rebuild met the gate within the draw margin",
              body: "On home/mobile, C is within the draw margin of B on every published gate timing. That meets the rule; it is not a framework win.",
            }
          : {
              tone: styles.verdictBehind, icon: CircleX, badge: "Home/mobile regression", title: "The published performance gate is not met",
              body: `On home/mobile, C is slower than B on ${names(verdict.worse)}. The rebuild needs more performance work before it passes this gate.`,
            };
  const costs = verdict.state === "pending" ? [] : challengeCosts(result);
  const javascript = result?.metrics.find((metric) => metric.key === "jsKb" && metric.unit === "KB");
  const Icon = view.icon;
  const work = CHALLENGE.work;

  return (
    <section className={styles.section} id="challenge" aria-labelledby="challenge-title" tabIndex={-1}>
      <p className={styles.eyebrow}><Swords size={14} aria-hidden="true" /> Challenge 2 · Rebuild without regression · B → C</p>
      <h2 id="challenge-title">The optimized Astro build became the performance gate.</h2>
      <p className={styles.lede}>{CHALLENGE.lede}</p>

      <div className={styles.challengeGrid}>
        <div className={styles.panel}>
          <h3>The rule</h3>
          <p className={styles.rule}>{CHALLENGE.rule}</p>
          <ul className={styles.terms}>
            {CHALLENGE.terms.map((term) => <li key={term}>{term}</li>)}
          </ul>
          <p className={styles.note}>
            {CHALLENGE.noSlower}
            {javascript?.base != null && javascript.candidate != null && <>{" "}In the current home/mobile medians, Next.js transferred {formatMetric(javascript.candidate, "KB", javascript.candidateAtLeast)} of JavaScript versus {formatMetric(javascript.base, "KB", javascript.baseAtLeast)} for optimized Astro.</>}
          </p>
        </div>

        <div className={`${styles.verdict} ${view.tone}`}>
          <p className={styles.verdictBadge}><Icon size={15} aria-hidden="true" /> {view.badge}</p>
          <h3>{view.title}</h3>
          <p>{view.body}</p>
          {costs.length > 0 && (
            <p>Measured trade-offs (optimized Astro → Next.js): {costs.map((metric) => `${metric.label}: ${formatMetric(metric.base, metric.unit, metric.baseAtLeast)} → ${formatMetric(metric.candidate, metric.unit, metric.candidateAtLeast)}`).join("; ")}. These byte totals do not decide the timing gate.</p>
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
        <Disclosure label="Next.js implementation details">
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
        </Disclosure>
      </article>
    </section>
  );
}
