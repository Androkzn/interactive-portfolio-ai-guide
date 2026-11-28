import { FlaskConical } from "lucide-react";
import { METHOD } from "@/lib/site-race/case-study";
import styles from "./case-study.module.css";

/** The methodology in four lines; the race's full method stays in the disclosure below it. */
export function MethodBox() {
  return (
    <div className={styles.methodBox}>
      <h3><FlaskConical size={17} aria-hidden="true" /> Method, in short</h3>
      <ul>{METHOD.map((line) => <li key={line}>{line}</li>)}</ul>
    </div>
  );
}
