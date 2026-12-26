import type { JSX } from "react";

import { Count } from "@/features/impact/components/count";
import type { Impact } from "@/features/impact/types/impact";
import type { ImpactUnresolved } from "@/features/impact/types/impact-unresolved";
import styles from "./impact-section.module.css";

export function UnresolvedImports({impact}: { impact: Impact }): JSX.Element {
  const rest: number = impact.unresolvedCount - impact.unresolved.length;
  return (
    <details className={styles.fold}>
      <summary>어떤 import 인지 보기</summary>
      <ul className={styles.paths}>
        {impact.unresolved.map((item: ImpactUnresolved, index: number): JSX.Element => (
          <li key={index}><code>{item.from}</code><span className={styles.arrow}> → </span><code>{item.spec}</code></li>
        ))}
      </ul>
      {rest > 0 ? <p className={styles.rest}>나머지 <Count value={rest} />건은 싣지 않았어요.</p> : <></>}
    </details>
  );
}
