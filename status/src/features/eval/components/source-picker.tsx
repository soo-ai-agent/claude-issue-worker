import type { SourceOption } from "@/features/eval/types/source-option";
import styles from "./eval-board.module.css";

interface SourcePickerProps {
  label: string;
  value: string;
  options: SourceOption[];
  onChange: (value: string) => void;
}

export function SourcePicker({ label, value, options, onChange }: SourcePickerProps) {
  return (
    <label className={styles.picker}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
