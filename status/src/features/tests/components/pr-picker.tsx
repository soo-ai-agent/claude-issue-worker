import type { JSX } from "react";

import styles from "@styles/app/routes/tests/tests.module.css";

export function PrPicker(
  { prs, picked, onPick }: { readonly prs: readonly number[]; readonly picked: number | null; readonly onPick: (pr: number) => void },
): JSX.Element {
  return (
    <label className={styles.picker}>
      PR
      <select value={picked ?? ""} onChange={(event): void => onPick(Number(event.target.value))}>
        {prs.map((pr: number) => <option key={pr} value={pr}>#{pr}</option>)}
      </select>
    </label>
  );
}
