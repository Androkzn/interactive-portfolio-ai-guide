import { HEADLINE, LANES } from "@/lib/site-race/case-study";
import { AstroLogo, NextLogo } from "@/components/hero/hero-explore-art";
import styles from "./case-study.module.css";

/** The page's opening: the two measured outcomes, then the three lanes the race below runs. */
export function LabIntro() {
  return (
    <section className={styles.intro} aria-labelledby="lab-title">
      <h1 id="lab-title">Two optimization challenges. One measured performance gate.</h1>
      <p className={styles.introLede}>{HEADLINE.sub}</p>
      <div className={styles.headlineLine} aria-label="Challenge 1 measured results">
        {HEADLINE.line.map(({ value, label }) => {
          const [baseline, final] = value.split(" / ");
          const metric = label.replace("baseline / final · ", "");

          return (
            <article className={styles.headlineMetric} key={label}>
              <p className={styles.headlineMetricLabel}>{metric}</p>
              <div className={styles.headlineComparison}>
                <span>
                  <small>Baseline</small>
                  <b>{baseline}</b>
                </span>
                <i aria-hidden="true">→</i>
                <span>
                  <small>Final</small>
                  <strong>{final}</strong>
                </span>
              </div>
            </article>
          );
        })}
      </div>
      <p className={styles.measurementNote}>
        <strong>About the numbers</strong>
        <span>Baseline: PageSpeed. Final: Lighthouse 13.6 locally with the same mobile preset. The live race below is measured separately.</span>
        <a href="#case-study">How challenge 1 was measured <span aria-hidden="true">→</span></a>
      </p>

      <h2 className={styles.lanesTitle}>One product. Three builds. Same content.</h2>
      <ul className={styles.lanes}>
        {LANES.map(({ key, letter, name, build, role, body }) => (
          <li key={key} className={`${styles.lane} ${styles[`lane_${key}`]}`}>
            <span className={styles.laneLetter} aria-hidden="true">{letter}</span>
            <div>
              <p className={styles.laneRole}>{role}</p>
              <p className={styles.laneName}>
                <span className={styles.laneLogo} aria-hidden="true">{key === "c" ? <NextLogo /> : <AstroLogo />}</span>
                <span>{name} <small>{build}</small></span>
              </p>
              <p className={styles.laneBody}>{body}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
