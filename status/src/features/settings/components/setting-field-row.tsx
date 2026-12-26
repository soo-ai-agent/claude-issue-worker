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

/** 설정 폼의 칸 하나입니다. 이름, 입력 칸, 도움말을 붙여 두고, 접는 칸이면 접는 줄 안에 넣습니다. */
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
        {/* 설정 파일에 적히는 이름은 찾는 사람만 보게 마우스를 올리면 나온다 */}
        <label className={styles.label} htmlFor={isCheckbox ? undefined : inputId} title={`설정 파일의 이름: ${row.field.name}`}>
          {/* 켜고 끄는 칸은 상자를 글 앞에 둬 이름과 바로 이어 읽히게 한다 */}
          {isCheckbox ? input : null}
          {row.field.label}
        </label>
      </div>
      {isCheckbox ? null : <div className={styles.control}>{input}</div>}
      {hasNotes ? <SettingNotes row={row} id={notesId} /> : null}
    </div>
  );
  return row.field.fold === undefined
    ? content
    : <details className={styles.fold} open={row.isOpen}><summary>{row.field.fold}</summary>{content}</details>;
}
