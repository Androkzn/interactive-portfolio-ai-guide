import { ArrowDown } from "lucide-react";
import { HEADLINE, LANES } from "@/lib/site-race/case-study";
import { AstroLogo, NextLogo } from "@/components/hero/hero-explore-art";
import { Disclosure } from "./disclosure";
import styles from "./case-study.module.css";

export function LabIntro() {
  return (
    <section className={styles.intro} aria-labelledby="lab-title">
      <h1 id="lab-title">Two web performance challenges.</h1>
      <p className={styles.introLede}>{HEADLINE.sub}</p>
      <p className={`${styles.jump} ${styles.introLinks}`}>
        <a href="#race">Live race <ArrowDown size={16} aria-hidden="true" /></a>
        <a href="#challenge-your-website">Compare your site <ArrowDown size={16} aria-hidden="true" /></a>
      </p>
    </section>
  );
}

export function LabHeadlineMetrics() {
  return (
    <>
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
        <span>Baseline: PageSpeed. Final: Lighthouse 13.6 locally with the same mobile preset. The live race is measured separately.</span>
      </p>
    </>
  );
}

export function LabBuilds() {
  return (
    <Disclosure label="Builds in this comparison">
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
    </Disclosure>
  );
}
