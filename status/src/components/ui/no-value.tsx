import type { JSX } from "react";
import styles from "./no-value.module.css";

export const EMPTY_VALUE: string = "—";

export function NoValue(): JSX.Element {
  return (
    <span className={styles.noValue} role="img" aria-label="없음">
      {EMPTY_VALUE}
    </span>
  );
}
