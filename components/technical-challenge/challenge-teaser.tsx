import Link from "next/link";
import { ArrowRight, Timer } from "lucide-react";
import { ChallengeTimelapse } from "./challenge-timelapse";
import styles from "./challenge-teaser.module.css";

export function ChallengeTeaser() {
  return (
    <section className={styles.section} id="technical-challenge" aria-labelledby="challenge-heading">
      <div className={styles.inner}>
        <div className={`workspace-section-heading ${styles.heading}`}>
          <div>
            <div className="section-eyebrow"><Timer size={14} aria-hidden="true" />Technical challenge</div>
            <h2 id="challenge-heading">AI coding <em>on the clock.</em></h2>
          </div>
          <Link className={styles.caseLink} href="/work/technical-challenge/">
            Read the full case study <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <ChallengeTimelapse />
      </div>
    </section>
  );
}
