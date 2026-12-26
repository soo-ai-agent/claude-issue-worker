import { type JSX, useId } from "react";

import { SettingInput } from "@/features/settings/components/setting-input";
import { SettingNotes } from "@/features/settings/components/setting-notes";
import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingRow } from "@/features/settings/utils/setting-row";
import styles from "./settings-form.module.css";

interface SettingFieldRowProps {
  readonly row: SettingRow;
  readonly onChange: (name: string, value: string) => void;
}

export function SettingFieldRow({ row, onChange }: SettingFieldRowProps): JSX.Element {
  const inputId: string = useId();
  const notesId: string = `${inputId}-notes`;
  const hasNotes: boolean = row.field.help !== undefined || row.hasDefaultNote || row.problem !== null;
  const isCheckbox: boolean = row.field.kind === FieldKind.CHECKBOX;
  const input: JSX.Element = (
    <SettingInput
      field={row.field}
      id={inputId}
      value={row.value}
      describedBy={hasNotes ? notesId : undefined}
      onChange={(value: string): void => onChange(row.field.name, value)}
    />
  );
  const content: JSX.Element = (
    <div className={isCheckbox ? styles.checkRow : styles.row}>
      <div className={styles.labelRow}>
        <label className={styles.label} htmlFor={isCheckbox ? undefined : inputId} title={`설정 파일의 이름: ${row.field.name}`}>
          {isCheckbox ? input : null}
          {row.field.label}
        </label>
      </div>
      {isCheckbox ? null : <div className={styles.control}>{input}</div>}
      {hasNotes ? <SettingNotes row={row} id={notesId} /> : null}
    </div>
  );
  return row.field.foldTitle === undefined
    ? content
    : <details className={styles.fold} open={row.isOpen}><summary>{row.field.foldTitle}</summary>{content}</details>;
}
