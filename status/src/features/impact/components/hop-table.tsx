import type { JSX } from "react";
import tableStyles from "@/components/ui/data-table.module.css";
import styles from "./impact-section.module.css";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import baseStyles from "@/components/ui/base.module.css";

export function HopTable({ hops }: { hops: ImpactHop[] }): JSX.Element {
  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table} aria-label="단계별 영향 받는 파일 수">
        <thead>
          <tr>
            <th scope="col">단계</th>
            <th scope="col">파일</th>
            <th scope="col">테스트</th>
            <th scope="col">누적</th>
          </tr>
        </thead>
        <tbody>
          {hops.map(
            (hop: ImpactHop): JSX.Element => (
              <tr key={hop.hop}>
                <th scope="row" className={styles.hop}>
                  <span className={baseStyles.data}>{hop.hop}</span>단계
                </th>
                <td>{hop.files}</td>
                <td>{hop.tests}</td>
                <td>{hop.total}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}
