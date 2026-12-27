// 설정 칸 하나. 이름, 입력 칸, 도움말과 고칠 점을 그린다
import { useId } from "react";

import { FieldKind, type SettingField } from "@/features/settings/types";
import { getPlaceholder, type SettingRow } from "@/features/settings/utils/setting-row";
import styles from "./settings-form.module.css";

interface SettingFieldRowProps {
  row: SettingRow;
  onChange: (name: string, value: string) => void;
}

export function SettingFieldRow({ row, onChange }: SettingFieldRowProps) {
  const { field } = row;
  const inputId = useId();
  const notesId = `${inputId}-notes`;
  const hasNotes = field.help !== undefined || row.hasDefaultNote || row.problem !== null;
  const isCheckbox = field.kind === FieldKind.CHECKBOX;

  const input = (
    <SettingInput
      field={field}
      id={inputId}
      value={row.value}
      describedBy={hasNotes ? notesId : undefined}
      onChange={(value) => onChange(field.name, value)}
    />
  );
  const content = (
    <div className={isCheckbox ? styles.checkRow : styles.row}>
      <div className={styles.labelRow}>
        <label
          className={styles.label}
          // 체크 상자는 이름표 안에 들어 있어 따로 잇지 않는다
          htmlFor={isCheckbox ? undefined : inputId}
          title={`설정 파일의 이름: ${field.name}`}
        >
          {isCheckbox && input}
          {field.label}
        </label>
      </div>
      {!isCheckbox && <div className={styles.control}>{input}</div>}
      {hasNotes && <SettingNotes row={row} id={notesId} />}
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

function SettingNotes({ row, id }: { row: SettingRow; id: string }) {
  const { field } = row;
  return (
    <span id={id} className={styles.notes}>
      {field.help !== undefined && <span className={styles.help}>{field.help}</span>}
      {row.hasDefaultNote && (
        <span className={styles.default}>
          기본값{" "}
          <strong>
            {field.defaultValue}
            {field.unit}
          </strong>
        </span>
      )}
      {row.problem !== null && (
        <span className={styles.problem} role="alert">
          {row.problem}
        </span>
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

function SettingInput({ field, id, value, describedBy, onChange }: SettingInputProps) {
  if (field.kind === FieldKind.CHECKBOX) {
    const checkedValue = field.checkedValue ?? "";
    const uncheckedValue = field.uncheckedValue ?? "";
    return (
      <input
        type="checkbox"
        id={id}
        aria-describedby={describedBy}
        checked={value === checkedValue}
        onChange={(event) => onChange(event.target.checked ? checkedValue : uncheckedValue)}
      />
    );
  }

  if (field.kind === FieldKind.SELECT) {
    const options = field.options ?? [];
    const isInOptions = options.some(([optionValue]) => optionValue === value);
    return (
      <select
        className={styles.select}
        id={id}
        aria-describedby={describedBy}
        disabled={field.disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {!isInOptions && <option value={value}>{value} (파일에 적힌 값)</option>}
        {options.map(([optionValue, text]) => (
          <option key={optionValue} value={optionValue}>
            {text}
          </option>
        ))}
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
          onChange={(event) => onChange(event.target.value)}
        />
        {field.unit !== undefined && <span className={styles.unit}>{field.unit}</span>}
      </span>
    );
  }
  return (
    <input
      id={id}
      aria-describedby={describedBy}
      placeholder={getPlaceholder(field)}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
