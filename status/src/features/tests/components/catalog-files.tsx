import type { JSX } from "react";
import { Link } from "react-router";

import { Section } from "@/components/ui/section";
import { TESTS_PATH } from "@/config/paths";
import styles from "@/features/tests/components/test-catalog.module.css";
import { TestKind } from "@/features/tests/utils/read-file-tests";
import type { CatalogFile, CatalogTest } from "@/features/tests/utils/test-catalog";
import baseStyles from "@/components/ui/base.module.css";

export function FileGroups({ files }: { files: CatalogFile[] }): JSX.Element {
  const screenFiles: CatalogFile[] = files.filter((file: CatalogFile): boolean => file.kind === TestKind.SCREEN);
  const basicFiles: CatalogFile[] = files.filter((file: CatalogFile): boolean => file.kind === TestKind.BASIC);
  if (screenFiles.length === 0) {
    return <FileGroup title="테스트 파일" files={basicFiles} />;
  }
  return (
    <>
      <FileGroup title={`화면 테스트 ${countTests(screenFiles)}개`} description="실제 브라우저로 화면을 눌러 보며 확인해요." hasCaptureLink files={screenFiles} />
      <FileGroup title={`기본 테스트 ${countTests(basicFiles)}개`} description="화면 없이 계산과 규칙이 맞는지 확인해요." files={basicFiles} />
    </>
  );
}

function countTests(files: readonly CatalogFile[]): number {
  return files.flatMap((file: CatalogFile): CatalogTest[] => file.tests).length;
}

interface FileGroupProps {
  title: string;
  description?: string;
  hasCaptureLink?: boolean;
  files: CatalogFile[];
}

function FileGroup({ title, description, hasCaptureLink = false, files }: FileGroupProps): JSX.Element {
  if (files.length === 0) {
    return <></>;
  }
  const captureLink: JSX.Element = <Link to={`${TESTS_PATH}/captures`}>캡처 보기</Link>;
  return (
    <Section title={title} description={description} card={false} actions={hasCaptureLink ? captureLink : undefined}>
      <div className={styles.files}>
        {files.map(
          (file: CatalogFile): JSX.Element => (
            <FileCard key={file.path} file={file} />
          ),
        )}
      </div>
    </Section>
  );
}

const OPEN_LIMIT: number = 10;

function FileCard({ file }: { file: CatalogFile }): JSX.Element {
  return (
    <details className={styles.file} open={file.tests.length <= OPEN_LIMIT}>
      <summary className={styles.fileHead}>
        <h4>
          <span className={styles.label}>파일</span> <span className={styles.path}>{file.path}</span>
        </h4>
        <span className={styles.count}>
          테스트 <span className={baseStyles.dataMuted}>{file.tests.length}</span>개
        </span>
      </summary>
      <ul className={styles.tests}>
        {file.tests.map(
          (test: CatalogTest, index: number): JSX.Element => (
            <TestItem key={index} test={test} />
          ),
        )}
      </ul>
      <details className={styles.code}>
        <summary>
          코드 보기<span className={baseStyles.srOnly}> — {file.path}</span>
        </summary>
        <pre tabIndex={0}>{file.text}</pre>
      </details>
    </details>
  );
}

function TestItem({ test }: { test: CatalogTest }): JSX.Element {
  return (
    <li className={styles.test}>
      <p className={styles.name}>
        {test.groups.length > 0 ? <span className={styles.group}>{test.groups.join(" › ")} › </span> : <></>}
        {test.name}
        {test.isSkipped ? (
          <span className={styles.skipped} title="코드에서 꺼 둔 테스트라 돌지 않아요">
            건너뜀
          </span>
        ) : (
          <></>
        )}
      </p>
      {test.steps.length > 0 ? <Steps steps={test.steps} pr={test.pr} /> : <></>}
    </li>
  );
}

export function Steps({ steps, pr }: { steps: string[]; pr: number | null }): JSX.Element {
  return (
    <div className={styles.does}>
      <span className={styles.label}>하는 일</span>
      <ol>
        {steps.map(
          (step: string, index: number): JSX.Element => (
            <li key={index}>{step}</li>
          ),
        )}
      </ol>
      {pr !== null ? (
        <span className={styles.source}>
          PR <span className={baseStyles.dataMuted}>#{pr}</span> 보고에서
        </span>
      ) : (
        <></>
      )}
    </div>
  );
}
