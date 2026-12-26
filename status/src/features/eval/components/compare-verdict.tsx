import type { JSX } from "react";
import { Link } from "react-router-dom";

import type { Comparison } from "@/features/eval/types/comparison";
import styles from "./eval-board.module.css";

/** 기준 결과보다 떨어진 칸이 있는지와, 있으면 어느 사례인지 적은 한 문장입니다. */
export function CompareVerdict({ comparison, casesTabTo }: { readonly comparison: Comparison; readonly casesTabTo: string | null }): JSX.Element {
  if (comparison.regressions === 0) {
    return <p className={styles.verdictLine}>기준 <code>{comparison.baselineLabel}</code> 결과와 견줘 떨어진 칸이 없어요.</p>;
  }
  return (
    <p className={styles.verdictLine}>
      기준 <code>{comparison.baselineLabel}</code> 결과보다 <span className="data">{comparison.regressions}</span>칸 떨어졌어요:
      {" "}<span className="data">{comparison.regressedNames.join(", ")}</span>.
      {casesTabTo === null ? null : <>{" "}<Link to={casesTabTo}>사례 탭에서 근거 보기</Link></>}
    </p>
  );
}
