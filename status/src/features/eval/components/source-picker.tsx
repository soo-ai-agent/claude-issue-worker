import type { ChangeEvent, JSX } from "react";

import type { SourceOption } from "@/features/eval/types/source-option";
import styles from "./eval-board.module.css";

interface SourcePickerProps {
  readonly label: string;
  readonly value: string;
  readonly options: readonly SourceOption[];
  readonly onChange: (value: string) => void;
}

/** 후보나 기준으로 볼 결과를 고르는 칸입니다. */
export function SourcePicker({ label, value, options, onChange }: SourcePickerProps): JSX.Element {
  return (
    <label className={styles.picker}>
      <span>{label}</span>
      <select value={value} onChange={(event: ChangeEvent<HTMLSelectElement>): void => onChange(event.target.value)}>
        {options.map((option: SourceOption): JSX.Element => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}
