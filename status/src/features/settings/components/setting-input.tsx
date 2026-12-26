import type { ChangeEvent, JSX } from "react";

import { SettingSelect } from "@/features/settings/components/setting-select";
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
  function changeText(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>): void {
    onChange(event.target.value);
  }

  if (field.kind === FieldKind.CHECKBOX) {
    const checkedValue: string = field.checkedValue ?? "";
    const uncheckedValue: string = field.uncheckedValue ?? "";
    return (
      <input
        type="checkbox"
        id={id}
        aria-describedby={describedBy}
        checked={value === checkedValue}
        onChange={(event: ChangeEvent<HTMLInputElement>): void => onChange(event.target.checked ? checkedValue : uncheckedValue)}
      />
    );
  }
  if (field.kind === FieldKind.SELECT) {
    return <SettingSelect field={field} id={id} value={value} describedBy={describedBy} onChange={changeText} />;
  }
  if (field.kind === FieldKind.MULTILINE) {
    return (
      <textarea
        rows={3}
        id={id}
        aria-describedby={describedBy}
        placeholder={getPlaceholder(field)}
        value={value}
        onChange={changeText}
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
          onChange={changeText}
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
      onChange={changeText}
    />
  );
}
