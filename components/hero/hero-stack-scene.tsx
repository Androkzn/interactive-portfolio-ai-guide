import { ArrowRight, Check, FileText } from "lucide-react";
import { AngularLogo, IonicLogo, ReactLogo, SpringLogo } from "./hero-explore-art";
import styles from "./hero-stack-scene.module.css";

function BudgetScreen() {
  return (
    <span className={styles.phone}>
      <span className={styles.balance}>
        <span className={styles.balanceAmount} />
        <span className={styles.balanceIcon} />
      </span>
      <span className={styles.chartArea}>
        <svg className={styles.chart} viewBox="0 0 40 20" preserveAspectRatio="none">
          <path d="M4 7h32M4 13h32M4 18h32" fill="none" stroke="#c6e1cf" strokeWidth=".8" />
          <path d="m4 16 7-3 7 1 7-6 6 2 5-6v14H4Z" fill="#a6d5b7" opacity=".7" />
          <path d="m4 16 7-3 7 1 7-6 6 2 5-6" fill="none" stroke="#206746" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="36" cy="4" r="1.6" fill="#206746" />
        </svg>
      </span>
      <span className={styles.activity}><i /><i /></span>
    </span>
  );
}

export function StackScene() {
  return (
    <span className={styles.scene} aria-hidden="true">
      <span className={styles.platform}>
        <BudgetScreen />
      </span>
      <span className={styles.transfer}>
        <ArrowRight className={styles.arrow} strokeWidth={1.8} />
        <span className={styles.specification}><FileText strokeWidth={1.65} /></span>
      </span>
      <span className={styles.platform}>
        <span className={styles.rebuilt}>
          <BudgetScreen />
          <span className={styles.verified}><Check strokeWidth={2.6} /></span>
        </span>
      </span>
      <span className={styles.brands}>
        <span className={`${styles.brand} ${styles.source}`}><ReactLogo /></span>
        <span className={styles.destination}>
          <span className={styles.brand}><IonicLogo /></span>
          <span className={styles.brand}><AngularLogo /></span>
          <span className={styles.brand}><SpringLogo /></span>
        </span>
      </span>
    </span>
  );
}
