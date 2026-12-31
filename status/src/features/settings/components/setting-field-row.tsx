import { useId, type ChangeEvent, type JSX } from "react";

import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";
import type { SettingOption } from "@/features/settings/types/setting-option";
import { getPlaceholder, type SettingRow } from "@/features/settings/utils/setting-row";
import styles from "./settings-form.module.css";

interface SettingFieldRowProps {
  row: SettingRow;
  onChange: (name: string, value: string) => void;
}

export function SettingFieldRow({ row, onChange }: SettingFieldRowProps): JSX.Element {
  const { field }: SettingRow = row;
  const inputId: string = useId();
  const notesId: string = `${inputId}-notes`;
  const hasNotes: boolean = field.help !== undefined || row.hasDefaultNote || row.problem !== null;
  const isCheckbox: boolean = field.kind === FieldKind.CHECKBOX;

  const input: JSX.Element = <SettingInput field={field} id={inputId} value={row.value} describedBy={hasNotes ? notesId : undefined} onChange={(value: string): void => onChange(field.name, value)} />;
  const content: JSX.Element = (
    <div className={isCheckbox ? styles.checkRow : styles.row}>
      <div className={styles.labelRow}>
        <label className={styles.label} htmlFor={isCheckbox ? undefined : inputId} title={`설정 파일의 이름: ${field.name}`}>
          {isCheckbox && input}
          {field.label}
        </label>
      </div>
      {!isCheckbox ? <div className={styles.control}>{input}</div> : <></>}
      {hasNotes ? <SettingNotes row={row} id={notesId} /> : <></>}
    </div>
  );

  if (field.foldTitle === undefined) {
    return content;
  }
  return (
    <details className={styles.fold} open={row.isOpen}>
      <summary>{field.foldTitle}</summary>
      {content}
    </details>
  );
}

function SettingNotes({ row, id }: { row: SettingRow; id: string }): JSX.Element {
  const { field }: SettingRow = row;
  return (
    <span id={id} className={styles.notes}>
      {field.help !== undefined ? <span className={styles.help}>{field.help}</span> : <></>}
      {row.hasDefaultNote ? (
        <span className={styles.default}>
          기본값{" "}
          <strong>
            {field.engineDefaultText}
            {field.unit}
          </strong>
        </span>
      ) : (
        <></>
      )}
      {row.problem !== null ? (
        <span className={styles.problem} role="alert">
          {row.problem}
        </span>
      ) : (
        <></>
      )}
    </span>
  );
}

interface SettingInputProps {
  field: SettingField;
  id: string;
  value: string;
  describedBy: string | undefined;
  onChange: (value: string) => void;
}

function SettingInput({ field, id, value, describedBy, onChange }: SettingInputProps): JSX.Element {
  if (field.kind === FieldKind.CHECKBOX) {
    const checkedValue: string = field.checkedValue ?? "";
    const uncheckedValue: string = field.uncheckedValue ?? "";
    return (
      <input
        type="checkbox"
        id={id}
        aria-describedby={describedBy}
        checked={value === checkedValue}
        onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => onChange(event.target.checked ? checkedValue : uncheckedValue)}
      />
    );
  }

  if (field.kind === FieldKind.SELECT) {
    const options: SettingOption[] = field.options ?? [];
    const isInOptions: boolean = options.some((option: SettingOption): boolean => option.value === value);
    return (
      <select
        className={styles.select}
        id={id}
        aria-describedby={describedBy}
        disabled={field.disabled}
        value={value}
        onChange={(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>): void => onChange(event.target.value)}
      >
        {!isInOptions ? <option value={value}>{value} (파일에 적힌 값)</option> : <></>}
        {options.map(
          (option: SettingOption): JSX.Element => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ),
        )}
      </select>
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
          onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => onChange(event.target.value)}
        />
        {field.unit !== undefined ? <span className={styles.unit}>{field.unit}</span> : <></>}
      </span>
    );
  }
  return (
    <input
      id={id}
      aria-describedby={describedBy}
      placeholder={getPlaceholder(field)}
      value={value}
      onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => onChange(event.target.value)}
    />
  );
}
