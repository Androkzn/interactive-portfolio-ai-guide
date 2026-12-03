import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import styles from "./case-study.module.css";

export function Disclosure({ label, id, children }: { label: string; id?: string; children: ReactNode }) {
  return (
    <details className={styles.disclosure} id={id}>
      <summary className={styles.disclosureLabel}>
        <span>{label}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <div className={styles.disclosureBody}>{children}</div>
    </details>
  );
}
