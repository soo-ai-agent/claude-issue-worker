import type { ChangeEvent } from "react";

import styles from "./tests.module.css";

interface PrPickerProps {
  prs: number[];
  picked: number | null;
  onPick: (pr: number) => void;
}

export function PrPicker({ prs, picked, onPick }: PrPickerProps) {
  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    onPick(Number(event.target.value));
  }

  return (
    <label className={styles.picker}>
      PR
      <select value={picked ?? ""} onChange={handleChange}>
        {prs.map((pr) => (
          <option key={pr} value={pr}>
            #{pr}
          </option>
        ))}
      </select>
    </label>
  );
}
