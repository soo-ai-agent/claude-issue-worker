import type { JSX } from "react";

import { CatalogDoes } from "@/features/tests/components/catalog-does";
import type { CatalogTest } from "@/features/tests/utils/test-catalog";
import styles from "./test-catalog.module.css";

/** 테스트 하나의 이름과 「하는 일」입니다. */
export function CatalogTestItem({ test }: { readonly test: CatalogTest }): JSX.Element {
  return (
    <li className={styles.test}>
      <p className={styles.name}>
        {test.groups.length === 0 ? <></> : <span className={styles.group}>{test.groups.join(" › ")} › </span>}
        {test.name}
        {test.isSkipped ? <span className={styles.skipped} title="코드에서 꺼 둔 테스트라 돌지 않아요">건너뜀</span> : <></>}
      </p>
      {test.steps.length === 0 ? <></> : <CatalogDoes steps={test.steps} pr={test.pr} />}
    </li>
  );
}
