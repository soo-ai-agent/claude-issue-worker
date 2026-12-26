import type { ChangeEvent, JSX } from "react";

import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";
import { getPlaceholder } from "@/features/settings/utils/setting-row";
import styles from "./settings-form.module.css";

interface SettingInputProps {
  readonly field: SettingField;
  readonly id: string;
  readonly value: string;
  readonly describedBy: string | undefined;
  readonly onChange: (value: string) => void;
}

export function SettingInput({ field, id, value, describedBy, onChange }: SettingInputProps): JSX.Element {
  if (field.kind === FieldKind.CHECKBOX) {
    return (
      <input
        type="checkbox"
        id={id}
        aria-describedby={describedBy}
        checked={value === (field.checkedValue ?? "")}
        onChange={(event: ChangeEvent<HTMLInputElement>): void => onChange(event.target.checked ? field.checkedValue ?? "" : field.uncheckedValue ?? "")}
      />
    );
  }
  if (field.kind === FieldKind.SELECT) {
    const options: readonly (readonly [string, string])[] = field.options ?? [];
    const isKnown: boolean = options.some(([optionValue]: readonly [string, string]): boolean => optionValue === value);
    return (
      <select
        className={styles.select}
        id={id}
        aria-describedby={describedBy}
        disabled={field.disabled}
        value={value}
        onChange={(event: ChangeEvent<HTMLSelectElement>): void => onChange(event.target.value)}
      >
        {isKnown ? null : <option value={value}>{value} (파일에 적힌 값)</option>}
        {options.map(([optionValue, text]: readonly [string, string]): JSX.Element => (
          <option key={optionValue} value={optionValue}>{text}</option>
        ))}
      </select>
    );
  }
  if (field.kind === FieldKind.MULTILINE) {
    return (
      <textarea
        rows={3}
        id={id}
        aria-describedby={describedBy}
        placeholder={getPlaceholder(field)}
        value={value}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => onChange(event.target.value)}
      />
    );
  }
  if (field.kind === FieldKind.NUMBER) {
    return (
      <span className={styles.numberRow}>
        <input
          className={styles.short}
          inputMode="decimal"
          id={id}
          aria-describedby={describedBy}
          placeholder={getPlaceholder(field)}
          value={value}
          onChange={(event: ChangeEvent<HTMLInputElement>): void => onChange(event.target.value)}
        />
        {field.unit === undefined ? null : <span className={styles.unit}>{field.unit}</span>}
      </span>
    );
  }
  return (
    <input
      id={id}
      aria-describedby={describedBy}
      placeholder={getPlaceholder(field)}
      value={value}
      onChange={(event: ChangeEvent<HTMLInputElement>): void => onChange(event.target.value)}
    />
  );
}
