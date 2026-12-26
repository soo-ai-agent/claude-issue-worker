import type { ChangeEvent, JSX } from "react";

import styles from "./tests.module.css";

interface PrPickerProps {
  readonly prs: readonly number[];
  readonly picked: number | null;
  readonly onPick: (pr: number) => void;
}

/** 볼 PR 을 고르는 칸입니다. */
export function PrPicker({ prs, picked, onPick }: PrPickerProps): JSX.Element {
  function handleChange(event: ChangeEvent<HTMLSelectElement>): void {
    onPick(Number(event.target.value));
  }

  return (
    <label className={styles.picker}>
      PR
      <select value={picked ?? ""} onChange={handleChange}>
        {prs.map((pr: number): JSX.Element => <option key={pr} value={pr}>#{pr}</option>)}
      </select>
    </label>
  );
}
