import type { ChangeEvent, JSX } from "react";

import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";
import { placeholderOf } from "@/features/settings/utils/setting-row";
import styles from "./settings-form.module.css";

interface SettingInputProps {
  readonly field: SettingField;
  readonly id: string;
  readonly value: string;
  // 도움말과 고칠 말의 id. 없으면 undefined
  readonly describedBy: string | undefined;
  readonly onChange: (value: string) => void;
}

/** 설정 항목 하나를 종류에 맞는 입력 칸으로 그립니다. */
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
    // 목록에 없는 값이 적혀 있으면 첫 항목으로 보이지 않게 그 값을 그대로 보여 준다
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
        placeholder={placeholderOf(field)}
        value={value}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => onChange(event.target.value)}
      />
    );
  }
  if (field.kind === FieldKind.NUMBER) {
    // 숫자만 적으니 칸을 짧게 두고 단위를 뒤에 붙인다. 빈 칸에는 기본값을 흐리게 보여 준다
    return (
      <span className={styles.numberRow}>
        <input
          className={styles.short}
          inputMode="decimal"
          id={id}
          aria-describedby={describedBy}
          placeholder={placeholderOf(field)}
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
      placeholder={placeholderOf(field)}
      value={value}
      onChange={(event: ChangeEvent<HTMLInputElement>): void => onChange(event.target.value)}
    />
  );
}
