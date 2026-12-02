import Link from "next/link";
import { ArrowRight, Timer } from "lucide-react";
import { ChallengeTimelapse } from "./challenge-timelapse";
import styles from "./challenge-teaser.module.css";

export function ChallengeTeaser() {
  return (
    <section className={styles.section} id="technical-challenge" aria-labelledby="challenge-heading" data-analytics-feature="technical_challenge">
      <div className={styles.inner}>
        <div className={`workspace-section-heading ${styles.heading}`}>
          <div>
            <div className="section-eyebrow section-eyebrow-prominent"><Timer size={14} aria-hidden="true" />Technical challenge</div>
            <h2 id="challenge-heading">AI coding <em>on the clock.</em></h2>
            <p className="workspace-heading-note">
              The NimbusStack brief gave me 60 minutes to ship an assistant that answers from the client&apos;s documents and switches
              providers if one fails. Replay the decisions I made under pressure and see which checks passed at the deadline and during the bonus hour.
            </p>
          </div>
          <Link className={styles.caseLink} href="/work/technical-challenge/" data-analytics-id="open_challenge_case_study">
            Read the full case study <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <ChallengeTimelapse />
      </div>
    </section>
  );
}
