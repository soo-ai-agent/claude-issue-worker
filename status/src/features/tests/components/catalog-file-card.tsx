import { CatalogTestItem } from "@/features/tests/components/catalog-test-item";
import type { CatalogFile } from "@/features/tests/utils/test-catalog";
import styles from "./test-catalog.module.css";

const OPEN_LIMIT = 10;

export function CatalogFileCard({ file }: { file: CatalogFile }) {
  return (
    <details className={styles.file} open={file.tests.length <= OPEN_LIMIT}>
      <summary className={styles.fileHead}>
        <h4>
          <span className={styles.label}>파일</span>{" "}
          <span className={styles.path}>{file.path}</span>
        </h4>
        <span className={styles.count}>
          테스트 <span className="data-muted">{file.tests.length}</span>개
        </span>
      </summary>
      <ul className={styles.tests}>
        {file.tests.map((test, index) => (
          <CatalogTestItem key={index} test={test} />
        ))}
      </ul>
      <details className={styles.code}>
        <summary>
          코드 보기<span className="sr-only"> — {file.path}</span>
        </summary>
        <pre tabIndex={0}>{file.text}</pre>
      </details>
    </details>
  );
}
