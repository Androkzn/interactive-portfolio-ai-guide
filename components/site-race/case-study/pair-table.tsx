import { LANES, formatMetric, type PairMetric, type PairResult } from "@/lib/site-race/case-study";
import styles from "./case-study.module.css";

const OUTCOME: Record<NonNullable<PairMetric["outcome"]>, { text: string; tone: string }> = {
  better: { text: "faster", tone: styles.pillGood },
  draw: { text: "draw", tone: styles.pillDraw },
  worse: { text: "slower", tone: styles.pillBad },
};
/** Byte rows read as weight, not speed. */
const BYTES: Partial<Record<NonNullable<PairMetric["outcome"]>, string>> = { better: "lighter", worse: "heavier" };
const pillText = (m: PairMetric & { outcome: NonNullable<PairMetric["outcome"]> }) =>
  (m.unit === "KB" && BYTES[m.outcome]) || OUTCOME[m.outcome].text;
const lane = (key: PairResult["base"]) => LANES.find((l) => l.key === key)!;

/**
 * Two lanes of the live race side by side, one row per scored metric, with the race's own verdict per
 * row. The medians and outcomes are the race engine's; this only lays them out.
 */
export function PairTable({ result, caption }: { result: PairResult; caption: string }) {
  const base = lane(result.base), candidate = lane(result.candidate);
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption>{caption} · median of {result.races} {result.races === 1 ? "race" : "races"} · {result.page} · {result.profile}</caption>
        <thead>
          <tr>
            <th scope="col">Metric</th>
            <th scope="col"><span className={`${styles.dot} ${styles[`dot_${base.key}`]}`} aria-hidden="true" />{base.letter} · {base.name}</th>
            <th scope="col"><span className={`${styles.dot} ${styles[`dot_${candidate.key}`]}`} aria-hidden="true" />{candidate.letter} · {candidate.name}</th>
            <th scope="col">{candidate.letter} is</th>
          </tr>
        </thead>
        <tbody>
          {result.metrics.map((m) => (
            <tr key={m.key}>
              <th scope="row">{m.label}</th>
              <td>{formatMetric(m.base, m.unit, m.baseAtLeast)}</td>
              <td>{formatMetric(m.candidate, m.unit, m.candidateAtLeast)}</td>
              <td>{m.outcome ? <span className={`${styles.pill} ${OUTCOME[m.outcome].tone}`}>{pillText({ ...m, outcome: m.outcome })}</span> : <span className={styles.pill}>no verdict</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
