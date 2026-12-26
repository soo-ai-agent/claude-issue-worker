import type { JSX } from "react";

import { CatalogTestItem } from "@/features/tests/components/catalog-test-item";
import type { CatalogFile, CatalogTest } from "@/features/tests/utils/test-catalog";
import styles from "./test-catalog.module.css";

// 테스트가 이보다 많은 파일은 접어 두고, 눌러서 편다
const OPEN_LIMIT: number = 10;

/** 테스트 파일 하나의 카드입니다. 그 안의 테스트와, 접어 둔 파일 코드를 보여 줘요. */
export function CatalogFileCard({ file }: { readonly file: CatalogFile }): JSX.Element {
  return (
    <details className={styles.file} open={file.tests.length <= OPEN_LIMIT}>
      <summary className={styles.fileHead}>
        <h4><span className={styles.label}>파일</span> <span className={styles.path}>{file.path}</span></h4>
        <span className={styles.count}>테스트 <span className="data-muted">{file.tests.length}</span>개</span>
      </summary>
      {/* 한 파일에 이름이 같은 테스트가 있을 수 있어 순서를 키로 쓴다. 목록은 끼거나 빠지지 않는다 */}
      <ul className={styles.tests}>{file.tests.map((test: CatalogTest, index: number): JSX.Element => <CatalogTestItem key={index} test={test} />)}</ul>
      <details className={styles.code}>
        <summary>코드 보기<span className="sr-only"> — {file.path}</span></summary>
        <pre tabIndex={0}>{file.text}</pre>
      </details>
    </details>
  );
}
