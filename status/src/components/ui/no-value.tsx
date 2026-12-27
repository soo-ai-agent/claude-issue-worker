import styles from "./no-value.module.css";

export const EMPTY_VALUE = "—";

export function NoValue() {
  return (
    <span className={styles.noValue} role="img" aria-label="없음">
      {EMPTY_VALUE}
    </span>
  );
}
