import { GitCompareArrows } from "lucide-react";
import { MIGRATION } from "@/lib/site-race/case-study";
import { Sources } from "./sources";
import styles from "./case-study.module.css";

/** The bridge from the case study to the challenge: parity was checked before speed was compared. */
export function Migration() {
  return (
    <section className={styles.section} id="migration" aria-labelledby="migration-title">
      <p className={styles.eyebrow}><GitCompareArrows size={14} aria-hidden="true" /> Migration · Astro → Next.js 16</p>
      <h2 id="migration-title">{MIGRATION.title}</h2>
      <p className={styles.lede}>{MIGRATION.body}</p>
      <ul className={styles.tools}>
        {MIGRATION.tools.map(({ name, what }) => (
          <li key={name}>
            <code>{name}</code>
            <p>{what}</p>
          </li>
        ))}
      </ul>
      <Sources ids={[...MIGRATION.sources]} />
    </section>
  );
}
