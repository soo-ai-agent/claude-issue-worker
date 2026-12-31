import type { ChangeEvent, JSX } from "react";
import styles from "./tests.module.css";

interface PrOption {
  pr: number;
  issue: number | null;
}

interface PrPickerProps {
  options: PrOption[];
  picked: number | null;
  onPick: (pr: number) => void;
}

export function PrPicker({ options, picked, onPick }: PrPickerProps): JSX.Element {
  return (
    <label className={styles.picker}>
      PR
      <select value={picked ?? ""} onChange={(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>): void => onPick(Number(event.target.value))}>
        {picked === null ? (
          <option value="" disabled>
            고르기
          </option>
        ) : (
          <></>
        )}
        {options.map(
          (option: PrOption): JSX.Element => (
            <option key={option.pr} value={option.pr}>
              {makeOptionText(option)}
            </option>
          ),
        )}
      </select>
    </label>
  );
}

function makeOptionText({ pr, issue }: PrOption): string {
  return issue === null ? `#${pr}` : `#${pr} · 이슈 #${issue}`;
}
