import { useId, type ChangeEvent, type JSX } from "react";

import { FieldKind, type SettingField, type SettingOption } from "@/features/settings/types";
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
  const hasNotes: boolean = field.help !== "" || row.hasDefaultNote || row.problem !== "";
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
      {field.help !== "" ? <span className={styles.help}>{field.help}</span> : <></>}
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
      {row.problem !== "" ? (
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
  describedBy?: string;
  onChange: (value: string) => void;
}

function SettingInput({ field, id, value, describedBy, onChange }: SettingInputProps): JSX.Element {
  if (field.kind === FieldKind.CHECKBOX) {
    return (
      <input
        type="checkbox"
        id={id}
        aria-describedby={describedBy}
        checked={value === field.checkedValue}
        onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => onChange(event.target.checked ? field.checkedValue : field.uncheckedValue)}
      />
    );
  }

  if (field.kind === FieldKind.SELECT) {
    const isInOptions: boolean = field.options.some((option: SettingOption): boolean => option.value === value);
    return (
      <select
        className={styles.select}
        id={id}
        aria-describedby={describedBy}
        disabled={field.isDisabled}
        value={value}
        onChange={(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>): void => onChange(event.target.value)}
      >
        {!isInOptions ? <option value={value}>{value} (파일에 적힌 값)</option> : <></>}
        {field.options.map(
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
  if (field.kind === FieldKind.TEXTAREA) {
    return (
      <textarea
        id={id}
        rows={4}
        aria-describedby={describedBy}
        placeholder={getPlaceholder(field)}
        value={value}
        onChange={(event: ChangeEvent<HTMLTextAreaElement, HTMLTextAreaElement>): void => onChange(event.target.value)}
      />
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
