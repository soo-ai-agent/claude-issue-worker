import type { SettingRow } from "@/features/settings/utils/setting-row";
import styles from "./settings-form.module.css";

export function SettingNotes({ row, id }: { row: SettingRow; id: string }) {
  return (
    <span id={id} className={styles.notes}>
      {row.field.help === undefined ? null : <span className={styles.help}>{row.field.help}</span>}
      {row.hasDefaultNote ? (
        <span className={styles.default}>
          기본값{" "}
          <strong>
            {row.field.defaultValue}
            {row.field.unit ?? ""}
          </strong>
        </span>
      ) : null}
      {row.problem === null ? null : (
        <span className={styles.problem} role="alert">
          {row.problem}
        </span>
      )}
    </span>
  );
}
