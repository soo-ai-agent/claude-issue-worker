import type { ChangeEvent } from "react";

import type { SettingField } from "@/features/settings/types/setting-field";
import styles from "./settings-form.module.css";

type SelectOption = [string, string];

interface SettingSelectProps {
  field: SettingField;
  id: string;
  value: string;
  describedBy: string | undefined;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
}

export function SettingSelect({ field, id, value, describedBy, onChange }: SettingSelectProps) {
  const options: SelectOption[] = field.options ?? [];
  const isKnown = options.some(([optionValue]) => optionValue === value);
  return (
    <select
      className={styles.select}
      id={id}
      aria-describedby={describedBy}
      disabled={field.disabled}
      value={value}
      onChange={onChange}
    >
      {isKnown ? null : <option value={value}>{value} (파일에 적힌 값)</option>}
      {options.map(([optionValue, text]) => (
        <option key={optionValue} value={optionValue}>
          {text}
        </option>
      ))}
    </select>
  );
}
