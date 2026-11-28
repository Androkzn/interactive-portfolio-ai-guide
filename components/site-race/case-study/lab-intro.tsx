import { Equal } from "lucide-react";
import { HEADLINE, LANE_PARITY, LANES } from "@/lib/site-race/case-study";
import { Sources } from "./sources";
import styles from "./case-study.module.css";

/** The page's opening: the result in one line, then the three lanes the race below runs. */
export function LabIntro() {
  return (
    <section className={styles.intro} aria-labelledby="lab-title">
      <h1 id="lab-title">Making a fast framework&apos;s site actually fast.</h1>
      <p className={styles.headlineLine}>
        {HEADLINE.line.map(({ value, label }, index) => (
          <span key={label}>{index > 0 && <i aria-hidden="true"> · </i>}<b>{value}</b> {label}</span>
        ))}
      </p>
      <p className={styles.introLede}>{HEADLINE.sub} <a href="#case-study">How I found it</a>.</p>
      <Sources ids={HEADLINE.line.map((f) => f.source)} summary="Source" />

      <h2 className={styles.lanesTitle}>The race below runs three builds of the same site at once</h2>
      <ul className={styles.lanes}>
        {LANES.map(({ key, letter, name, build, role, body }) => (
          <li key={key} className={`${styles.lane} ${styles[`lane_${key}`]}`}>
            <span className={styles.laneLetter} aria-hidden="true">{letter}</span>
            <div>
              <p className={styles.laneRole}>Lane {letter} · {role}</p>
              <p className={styles.laneName}>{name} <small>{build}</small></p>
              <p className={styles.laneBody}>{body}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className={styles.parity}><Equal size={16} aria-hidden="true" /><span>{LANE_PARITY}</span></p>
    </section>
  );
}
