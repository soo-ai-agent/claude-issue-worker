import type { ChangeEvent, JSX } from "react";
import styles from "@/features/logs/components/logs.module.css";

interface LogToggleProps {
  label: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}

export function LogToggle({ label, isOn, onChange }: LogToggleProps): JSX.Element {
  return (
    <label className={styles.toggle}>
      <input type="checkbox" checked={isOn} onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => onChange(event.target.checked)} />
      {label}
    </label>
  );
}
