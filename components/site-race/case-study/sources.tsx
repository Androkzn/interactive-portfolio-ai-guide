import { FileSearch } from "lucide-react";
import { SOURCES, type SourceId } from "@/lib/site-race/case-study";
import styles from "./case-study.module.css";

/** Where a card's numbers come from, behind a small disclosure: label plus the file or commit. */
export function Sources({ ids, summary = "Sources" }: { ids: SourceId[]; summary?: string }) {
  const unique = [...new Set(ids)];
  return (
    <details className={styles.sources}>
      <summary><FileSearch size={14} aria-hidden="true" /> {summary} <span>({unique.length})</span></summary>
      <ul>
        {unique.map((id) => (
          <li key={id}><b>{SOURCES[id].label}</b> <span>{SOURCES[id].detail}</span></li>
        ))}
      </ul>
    </details>
  );
}
