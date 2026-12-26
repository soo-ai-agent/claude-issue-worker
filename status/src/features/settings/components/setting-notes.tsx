import type { JSX } from "react";

import type { SettingRow } from "@/features/settings/utils/setting-row";
import styles from "./settings-form.module.css";

/** 칸 아래 도움말, 기본값, 고칠 말입니다. 입력 칸이 aria-describedby 로 이어 읽어요. */
export function SettingNotes({ row, id }: { row: SettingRow; id: string }): JSX.Element {
  return (
    <span id={id} className={styles.notes}>
      {row.field.help === undefined ? null : <span className={styles.help}>{row.field.help}</span>}
      {row.hasDefaultNote
        ? (
          <span className={styles.default}>
            기본값 <strong>{row.field.defaultValue}{row.field.unit ?? ""}</strong>
          </span>
        )
        : null}
      {row.problem === null ? null : <span className={styles.problem} role="alert">{row.problem}</span>}
    </span>
  );
}
