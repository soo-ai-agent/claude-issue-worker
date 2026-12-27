import styles from "./tests.module.css";

interface PrPickerProps {
  prs: number[];
  picked: number;
  onPick: (pr: number) => void;
}

export function PrPicker({ prs, picked, onPick }: PrPickerProps) {
  return (
    <label className={styles.picker}>
      PR
      <select value={picked} onChange={(event) => onPick(Number(event.target.value))}>
        {prs.map((pr) => (
          <option key={pr} value={pr}>
            #{pr}
          </option>
        ))}
      </select>
    </label>
  );
}
