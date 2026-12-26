import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { TESTS_PATH } from "@/config/paths";
import { CatalogDoes } from "@/features/tests/components/catalog-does";
import { CatalogGroupSection } from "@/features/tests/components/catalog-group-section";
import { CatalogStepsNote } from "@/features/tests/components/catalog-steps-note";
import { NoTester } from "@/features/tests/components/no-tester";
import { type TestCatalogView, useTestCatalog } from "@/features/tests/hooks/use-test-catalog";
import type { CatalogGroup } from "@/features/tests/types/catalog-group";
import type { UnmatchedStep } from "@/features/tests/types/unmatched-step";
import page from "./tests.module.css";
import styles from "./test-catalog.module.css";

/** E2E 테스트의 테스트 목록 탭입니다. 저장소에 지금 있는 테스트를 파일로 묶어, 테스터가 적은 「하는 일」과 함께 보여 줘요. */
export function TestCatalog(): JSX.Element {
  const catalog: TestCatalogView = useTestCatalog();
  if (catalog.status === "pending") {
    return <QueryLoading />;
  }
  if (catalog.status === "error") {
    return <QueryErrorNotice error={catalog.error} />;
  }
  if (catalog.status === "absent") {
    return <NoTester />;
  }
  if (catalog.status === "noPaths") {
    return (
      <EmptyState
        title="테스트 경로가 비어 있어 어떤 파일이 테스트인지 알 수 없어요."
        action={<Link className="button" to={`${TESTS_PATH}/settings`}>테스트 경로 적기</Link>}
      />
    );
  }
  if (catalog.status === "unreadable") {
    return <EmptyState title="저장소의 파일 목록을 읽지 못했어요." description="아직 커밋이 없거나, 파일이 너무 많은 저장소예요." />;
  }
  if (catalog.status === "empty") {
    return (
      <EmptyState
        title="아직 테스트가 없어요."
        description={<>테스터가 PR 을 확인할 때 만들어요. 지금 테스트 경로는 <code className="data">{catalog.testPaths}</code> 예요.</>}
        action={<Link className="button" to={`${TESTS_PATH}/settings`}>테스트 경로 바꾸기</Link>}
      />
    );
  }
  return (
    <div className={page.page}>
      <p className={page.headline}>
        <span>
          {catalog.readCount < catalog.fileCount
            ? <>테스트 경로의 파일 <strong className="data">{catalog.fileCount}</strong>개 가운데 <strong className="data">{catalog.readCount}</strong>개만 읽었어요. 그 안에 </>
            : <></>}
          테스트 파일 <strong className="data">{catalog.testFileCount}</strong>개, 테스트 <strong className="data">{catalog.testCount}</strong>개
        </span>
      </p>
      {catalog.fileCount > catalog.attemptedCount
        ? <p className={page.muted}>파일이 많아 <span className="data-muted">{catalog.attemptedCount}</span>개까지만 읽었어요. 나머지 <span className="data-muted">{catalog.fileCount - catalog.attemptedCount}</span>개는 여기에 나오지 않아요.</p>
        : <></>}
      {catalog.missing.length > 0
        ? <p className={page.warn}>읽지 못한 파일이 있어요: <span className="data">{catalog.missing.join(", ")}</span>. 잠시 뒤 다시 열어 주세요.</p>
        : <></>}
      {catalog.hasSkipped
        ? <p className={page.muted}>「건너뜀」은 코드에서 꺼 둔 테스트라 돌지 않아요.</p>
        : <></>}
      <CatalogStepsNote note={catalog.stepsNote} />
      {catalog.groups.map((group: CatalogGroup): JSX.Element => <CatalogGroupSection key={group.title} group={group} />)}
      {catalog.unmatched.length === 0
        ? <></>
        : (
          <details className={styles.others}>
            <summary>테스트 이름과 맞지 않은 설명 <span className="data-muted">{catalog.unmatched.length}</span>개</summary>
            <p className={page.muted}>테스터가 보고에 적었지만 위 테스트와 이름이 맞지 않아 붙이지 못한 설명이에요.</p>
            <ul className={`${styles.file} ${styles.tests}`}>
              {/* 같은 이름의 줄이 여러 보고에 있을 수 있어 순서를 키로 쓴다. 목록은 끼거나 빠지지 않는다 */}
              {catalog.unmatched.map((row: UnmatchedStep, index: number): JSX.Element => (
                <li key={index} className={styles.test}>
                  <p className={styles.name}>{row.name}</p>
                  <CatalogDoes steps={row.steps} pr={row.pr} />
                </li>
              ))}
            </ul>
          </details>
        )}
      {catalog.others.length === 0
        ? <></>
        : (
          <details className={styles.others}>
            <summary>테스트 이름을 읽지 못한 파일 <span className="data-muted">{catalog.others.length}</span>개</summary>
            <p className={page.muted}>위의 수에는 넣지 않았어요.</p>
            <ul>{catalog.others.map((path: string): JSX.Element => <li key={path} className={styles.path}>{path}</li>)}</ul>
          </details>
        )}
    </div>
  );
}
