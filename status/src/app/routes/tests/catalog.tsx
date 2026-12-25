import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { TESTS_PATH } from "@/config/dashboard";
import { NoTester } from "@/features/tests/components/no-tester";
import { type TestCatalog, useGetTestCatalog } from "@/features/tests/hooks/use-get-test-catalog";
import { type CatalogFile, type CatalogTest, type ReportStep, TestKind, stepsOf } from "@/features/tests/utils/test-catalog";
import page from "@styles/app/routes/tests/tests.module.css";
import styles from "@styles/app/routes/tests/catalog.module.css";

const KIND_TITLE: Record<TestKind, string> = {
  [TestKind.SCREEN]: "화면 테스트",
  [TestKind.BASIC]: "기본 테스트",
};

const KIND_HINT: Record<TestKind, string> = {
  [TestKind.SCREEN]: "실제 브라우저로 화면을 눌러 보며 확인해요.",
  [TestKind.BASIC]: "화면 없이 계산과 규칙이 맞는지 확인해요.",
};

function countOf(files: readonly CatalogFile[]): number {
  return files.reduce((sum: number, file: CatalogFile) => sum + file.tests.length, 0);
}

// 「하는 일」의 단계와, 그 설명이 적힌 보고. 보고는 그 PR 의 코드로 쓴 것이라 출처를 같이 보인다
function Does({ steps, pr }: { readonly steps: readonly string[]; readonly pr: number | null }): JSX.Element {
  return (
    <div className={styles.does}>
      <span className={styles.label}>하는 일</span>
      <ol>{steps.map((step: string, index: number) => <li key={index}>{step}</li>)}</ol>
      {pr === null ? null : <span className={styles.source}>PR <span className="data-muted">#{pr}</span> 보고에서</span>}
    </div>
  );
}

function TestItem({ test }: { readonly test: CatalogTest }): JSX.Element {
  return (
    <li className={styles.test}>
      <p className={styles.name}>
        {test.groups.length === 0 ? null : <span className={styles.group}>{test.groups.join(" › ")} › </span>}
        {test.name}
        {test.isSkipped ? <span className={styles.skipped} title="코드에서 꺼 둔 테스트라 돌지 않아요">건너뜀</span> : null}
      </p>
      {test.steps.length === 0 ? null : <Does steps={test.steps} pr={test.pr} />}
    </li>
  );
}

// 테스트가 이보다 많은 파일은 접어 두고, 눌러서 편다
const OPEN_LIMIT: number = 10;

function FileCard({ file }: { readonly file: CatalogFile }): JSX.Element {
  return (
    <details className={styles.file} open={file.tests.length <= OPEN_LIMIT}>
      <summary className={styles.fileHead}>
        <h4><span className={styles.label}>파일</span> <span className={styles.path}>{file.path}</span></h4>
        <span className={styles.count}>테스트 <span className="data-muted">{file.tests.length}</span>개</span>
      </summary>
      <ul className={styles.tests}>{file.tests.map((test: CatalogTest, index: number) => <TestItem key={index} test={test} />)}</ul>
      <details className={styles.code}>
        <summary>코드 보기<span className="sr-only"> — {file.path}</span></summary>
        <pre tabIndex={0}>{file.text}</pre>
      </details>
    </details>
  );
}

// 「하는 일」을 읽는 중인지, 읽지 못했는지, 아직 적힌 적이 없는지만 알린다. 적혀 있으면 테스트마다 보이므로 말하지 않는다
function StepsNote({ catalog, described }: { readonly catalog: TestCatalog; readonly described: number }): JSX.Element | null {
  if (catalog.isStepsPending) {
    return <p className={page.muted}>「하는 일」을 읽는 중이에요…</p>;
  }
  if (catalog.isStepsError) {
    return <p className={page.warn}>「하는 일」을 읽지 못한 보고가 있어요. 잠시 뒤 다시 열어 주세요.</p>;
  }
  return described === 0
    ? <p className={page.muted}>테스트가 「하는 일」은 테스터가 테스트를 새로 쓰거나 고칠 때 적어요. 아직 적힌 것이 없어요.</p>
    : null;
}

export function TestCatalogRoute(): JSX.Element {
  const catalog: TestCatalog = useGetTestCatalog();
  if (catalog.isPending) {
    return <QueryLoading />;
  }
  if (catalog.error !== null) {
    return <QueryErrorNotice error={catalog.error} />;
  }
  if (!catalog.hasTester) {
    return <NoTester />;
  }
  if (catalog.testPaths.trim() === "") {
    return (
      <EmptyState
        title="테스트 경로가 비어 있어 어떤 파일이 테스트인지 알 수 없어요."
        action={<Link className="button" to={`${TESTS_PATH}/settings`}>테스트 경로 적기</Link>}
      />
    );
  }
  if (catalog.isUnreadable) {
    return <EmptyState title="저장소의 파일 목록을 읽지 못했어요." description="아직 커밋이 없거나, 파일이 너무 많은 저장소예요." />;
  }
  if (catalog.fileCount === 0) {
    return (
      <EmptyState
        title="아직 테스트가 없어요."
        description={<>테스터가 PR 을 확인할 때 만들어요. 지금 테스트 경로는 <code className="data">{catalog.testPaths}</code> 예요.</>}
        action={<Link className="button" to={`${TESTS_PATH}/settings`}>테스트 경로 바꾸기</Link>}
      />
    );
  }
  const files: readonly CatalogFile[] = catalog.files;
  const tests: CatalogTest[] = files.flatMap((file: CatalogFile) => file.tests);
  const described: number = tests.filter((test: CatalogTest) => test.steps.length > 0).length;
  const screen: CatalogFile[] = files.filter((file: CatalogFile) => file.kind === TestKind.SCREEN);
  const basic: CatalogFile[] = files.filter((file: CatalogFile) => file.kind === TestKind.BASIC);
  // 화면 테스트가 하나도 없으면 종류를 가르지 않고 파일로만 묶는다
  const groups: readonly (readonly [string, string | null, readonly CatalogFile[]])[] = screen.length === 0
    ? [["테스트 파일", null, files]]
    : [[KIND_TITLE[TestKind.SCREEN], KIND_HINT[TestKind.SCREEN], screen], [KIND_TITLE[TestKind.BASIC], KIND_HINT[TestKind.BASIC], basic]];
  // 읽으려고 한 파일 수. 많으면 상한까지만 읽는다
  const attempted: number = catalog.readCount + catalog.missing.length;
  return (
    <div className={page.page}>
      <p className={page.headline}>
        <span>
          {catalog.readCount < catalog.fileCount
            ? <>테스트 경로의 파일 <strong className="data">{catalog.fileCount}</strong>개 가운데 <strong className="data">{catalog.readCount}</strong>개만 읽었어요. 그 안에 </>
            : null}
          테스트 파일 <strong className="data">{files.length}</strong>개, 테스트 <strong className="data">{tests.length}</strong>개
        </span>
      </p>
      {catalog.fileCount > attempted
        ? <p className={page.muted}>파일이 많아 <span className="data-muted">{attempted}</span>개까지만 읽었어요. 나머지 <span className="data-muted">{catalog.fileCount - attempted}</span>개는 여기에 나오지 않아요.</p>
        : null}
      {catalog.missing.length > 0
        ? <p className={page.warn}>읽지 못한 파일이 있어요: <span className="data">{catalog.missing.join(", ")}</span>. 잠시 뒤 다시 열어 주세요.</p>
        : null}
      {tests.some((test: CatalogTest) => test.isSkipped)
        ? <p className={page.muted}>「건너뜀」은 코드에서 꺼 둔 테스트라 돌지 않아요.</p>
        : null}
      <StepsNote catalog={catalog} described={described} />
      {groups.filter(([, , list]) => list.length > 0).map(([title, hint, list]) => (
        <Section
          key={title}
          title={hint === null ? title : `${title} ${countOf(list)}개`}
          description={hint ?? undefined}
          card={false}
          actions={title === KIND_TITLE[TestKind.SCREEN] ? <Link to={`${TESTS_PATH}/captures`}>캡처 보기</Link> : undefined}
        >
          <div className={styles.files}>{list.map((file: CatalogFile) => <FileCard key={file.path} file={file} />)}</div>
        </Section>
      ))}
      {catalog.unmatched.length === 0
        ? null
        : (
          <details className={styles.others}>
            <summary>테스트 이름과 맞지 않은 설명 <span className="data-muted">{catalog.unmatched.length}</span>개</summary>
            <p className={page.muted}>테스터가 보고에 적었지만 위 테스트와 이름이 맞지 않아 붙이지 못한 설명이에요.</p>
            <ul className={`${styles.file} ${styles.tests}`}>
              {catalog.unmatched.map((row: ReportStep, index: number) => (
                <li key={index} className={styles.test}>
                  <p className={styles.name}>{row.name}</p>
                  <Does steps={stepsOf(row)} pr={row.pr} />
                </li>
              ))}
            </ul>
          </details>
        )}
      {catalog.others.length === 0
        ? null
        : (
          <details className={styles.others}>
            <summary>테스트 이름을 읽지 못한 파일 <span className="data-muted">{catalog.others.length}</span>개</summary>
            <p className={page.muted}>위의 수에는 넣지 않았어요.</p>
            <ul>{catalog.others.map((path: string) => <li key={path} className={styles.path}>{path}</li>)}</ul>
          </details>
        )}
    </div>
  );
}
