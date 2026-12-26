import type { JSX } from "react";

import { Count } from "@/features/impact/components/count";
import type { Impact } from "@/features/impact/types/impact";
import type { ImpactUnresolved } from "@/features/impact/types/impact-unresolved";
import styles from "./impact-section.module.css";

/** 어디를 가리키는지 알아내지 못한 import 목록입니다. 경로와 spec 은 글로만 그려요. 기록 브랜치에서 온 값이라 링크로 쓰지 않습니다. */
export function UnresolvedImports({impact}: { impact: Impact }): JSX.Element {
  const rest: number = impact.unresolvedCount - impact.unresolved.length;
  return (
    <details className={styles.fold}>
      {/* 건수는 바로 위 이유 목록(엔진의 reasons)에 이미 있다 */}
      <summary>어떤 import 인지 보기</summary>
      <ul className={styles.paths}>
        {/* 같은 파일의 같은 import 가 거듭 실릴 수 있고 따로 id 가 없다. 목록은 읽은 뒤 순서가 바뀌지 않아 차례를 key 로 쓴다 */}
        {impact.unresolved.map((item: ImpactUnresolved, index: number): JSX.Element => (
          <li key={index}><code>{item.from}</code><span className={styles.arrow}> → </span><code>{item.spec}</code></li>
        ))}
      </ul>
      {rest > 0 ? <p className={styles.rest}>나머지 <Count value={rest} />건은 싣지 않았어요.</p> : <></>}
    </details>
  );
}
