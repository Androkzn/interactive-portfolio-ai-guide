import Link from "next/link";
import { ShareSection } from "@/components/share-section";
import { ArrowRight, Timer } from "lucide-react";
import { ShowcaseTags } from "@/components/showcase-tags";
import { ChallengeTimelapse } from "./challenge-timelapse";
import styles from "./challenge-teaser.module.css";
import { FailureRequirement } from "./failure-requirement";

export function ChallengeTeaser() {
  return (
    <section className={styles.section} id="technical-challenge" aria-labelledby="challenge-heading" data-analytics-feature="technical_challenge">
      <div className={styles.inner}>
        <div className={`workspace-section-heading ${styles.heading}`}>
          <div>
            <div className="section-eyebrow section-eyebrow-prominent"><Timer size={14} aria-hidden="true" />Technical challenge</div>
            <div className="share-heading"><h2 id="challenge-heading">Ship an AI assistant <em>in 60 minutes.</em></h2><ShareSection path="/#technical-challenge" /></div>
            <ShowcaseTags tags={["RAG", "LLM Evals", "AI Coding Agents", "Specification-Driven Development", "TypeScript", "Playwright", "LLM Failover", "BM25 Search", "Streaming", "Server-Only API Keys"]} />
            <p className="workspace-heading-note">
              I used AI coding agents to build an assistant that answers from the client&apos;s documents and switches providers if one fails.
              One invented or unsupported answer meant <FailureRequirement />. The brief also set strict reliability and security requirements.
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
