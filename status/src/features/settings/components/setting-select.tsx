import type { ChangeEvent } from "react";

import type { SettingField } from "@/features/settings/types/setting-field";
import styles from "./settings-form.module.css";

type SelectOption = readonly [string, string];

interface SettingSelectProps {
  readonly field: SettingField;
  readonly id: string;
  readonly value: string;
  readonly describedBy: string | undefined;
  readonly onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
}

export function SettingSelect({ field, id, value, describedBy, onChange }: SettingSelectProps) {
  const options: readonly SelectOption[] = field.options ?? [];
  const isKnown = options.some(([optionValue]) => optionValue === value);
  return (
    <select className={styles.select} id={id} aria-describedby={describedBy} disabled={field.disabled} value={value} onChange={onChange}>
      {isKnown ? null : <option value={value}>{value} (파일에 적힌 값)</option>}
      {options.map(([optionValue, text]) => <option key={optionValue} value={optionValue}>{text}</option>)}
    </select>
  );
}
