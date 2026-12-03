"use client";

import { useId, useState } from "react";
import styles from "./challenge-teaser.module.css";

export function FailureRequirement() {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span className={styles.requirementWrap} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}>
      <button type="button" className={styles.failure} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} onFocus={() => setOpen(true)}>automatic failure</button>
      <span id={id} className={styles.requirementTip} hidden={!open}>
        <span className={styles.requirementLabel}>Challenge brief · G-DOCS</span>
        <strong>Answers must come from the supplied documents.</strong>
        <span>One invented or unsupported answer fails the challenge outright—even if the rest of the tests pass.</span>
        <small>Requirement summary</small>
      </span>
    </span>
  );
}
