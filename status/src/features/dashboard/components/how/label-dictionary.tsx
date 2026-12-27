import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { LABEL_INFOS } from "@/config/engine";
import { TONE_BY_LABEL } from "@/features/dashboard/utils/label-tone";
import tableStyles from "@/components/ui/data-table.module.css";
import styles from "./how.module.css";

export function LabelDictionary() {
  return (
    <Section title="라벨 사전" card={false}>
      <p className={styles.tableHint}>표는 옆으로 밀어 볼 수 있어요.</p>
      <div className={tableStyles.scroll}>
        <table className={`${tableStyles.table} ${styles.labelTable}`}>
          <thead>
            <tr>
              <th>라벨</th>
              <th>어디에</th>
              <th>누가 붙이나</th>
              <th>뜻</th>
              <th>사람이 할 일</th>
            </tr>
          </thead>
          <tbody>
            {LABEL_INFOS.map((info) => (
              <tr key={info.label}>
                <td>
                  <StatusBadge tone={TONE_BY_LABEL[info.label]} label={info.label} />
                </td>
                <td>{info.where}</td>
                <td>{info.addedBy}</td>
                <td>{info.meaning}</td>
                <td>{info.personTodo}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
