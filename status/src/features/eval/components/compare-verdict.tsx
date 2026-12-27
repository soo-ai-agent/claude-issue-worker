import { Link } from "react-router-dom";

import type { Comparison } from "@/features/eval/types/comparison";
import styles from "./eval-board.module.css";

export function CompareVerdict({
  comparison,
  casesTabTo,
}: {
  comparison: Comparison;
  casesTabTo: string | null;
}) {
  if (comparison.regressionCount === 0) {
    return (
      <p className={styles.verdictLine}>
        기준 <code>{comparison.baselineLabel}</code> 결과와 견줘 떨어진 칸이 없어요.
      </p>
    );
  }
  return (
    <p className={styles.verdictLine}>
      기준 <code>{comparison.baselineLabel}</code> 결과보다{" "}
      <span className="data">{comparison.regressionCount}</span>칸 떨어졌어요:{" "}
      <span className="data">{comparison.regressedCaseNames.join(", ")}</span>.
      {casesTabTo === null ? null : (
        <>
          {" "}
          <Link to={casesTabTo}>사례 탭에서 근거 보기</Link>
        </>
      )}
    </p>
  );
}
