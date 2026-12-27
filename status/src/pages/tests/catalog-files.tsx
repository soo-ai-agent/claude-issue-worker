// 테스트 파일을 화면 테스트와 기본 테스트로 나누고, 파일마다 테스트 이름과 「하는 일」을 늘어놓는다
import { Link } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { TESTS_PATH } from "@/config/paths";
import styles from "@/features/tests/components/test-catalog.module.css";
import { TestKind } from "@/features/tests/utils/read-file-tests";
import type { CatalogFile, CatalogTest } from "@/features/tests/utils/test-catalog";

export function FileGroups({ files }: { files: CatalogFile[] }) {
  const screenFiles = files.filter((file) => file.kind === TestKind.SCREEN);
  const basicFiles = files.filter((file) => file.kind === TestKind.BASIC);
  // 한 가지뿐이면 나누지 않는다
  if (screenFiles.length === 0) {
    return <FileGroup title="테스트 파일" files={basicFiles} />;
  }
  return (
    <>
      <FileGroup
        title={`화면 테스트 ${countTests(screenFiles)}개`}
        description="실제 브라우저로 화면을 눌러 보며 확인해요."
        hasCaptureLink
        files={screenFiles}
      />
      <FileGroup
        title={`기본 테스트 ${countTests(basicFiles)}개`}
        description="화면 없이 계산과 규칙이 맞는지 확인해요."
        files={basicFiles}
      />
    </>
  );
}

function countTests(files: CatalogFile[]): number {
  return files.flatMap((file) => file.tests).length;
}

interface FileGroupProps {
  title: string;
  description?: string;
  hasCaptureLink?: boolean;
  files: CatalogFile[];
}

function FileGroup({ title, description, hasCaptureLink = false, files }: FileGroupProps) {
  if (files.length === 0) {
    return null;
  }
  const captureLink = <Link to={`${TESTS_PATH}/captures`}>캡처 보기</Link>;
  return (
    <Section
      title={title}
      description={description}
      card={false}
      actions={hasCaptureLink ? captureLink : undefined}
    >
      <div className={styles.files}>
        {files.map((file) => (
          <FileCard key={file.path} file={file} />
        ))}
      </div>
    </Section>
  );
}

// 테스트가 이보다 많은 파일은 접어 둔다
const OPEN_LIMIT = 10;

function FileCard({ file }: { file: CatalogFile }) {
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
          <TestItem key={index} test={test} />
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

function TestItem({ test }: { test: CatalogTest }) {
  return (
    <li className={styles.test}>
      <p className={styles.name}>
        {test.groups.length > 0 && (
          <span className={styles.group}>{test.groups.join(" › ")} › </span>
        )}
        {test.name}
        {test.isSkipped && (
          <span className={styles.skipped} title="코드에서 꺼 둔 테스트라 돌지 않아요">
            건너뜀
          </span>
        )}
      </p>
      {test.steps.length > 0 && <Steps steps={test.steps} pr={test.pr} />}
    </li>
  );
}

export function Steps({ steps, pr }: { steps: string[]; pr: number | null }) {
  return (
    <div className={styles.does}>
      <span className={styles.label}>하는 일</span>
      <ol>
        {steps.map((step, index) => (
          <li key={index}>{step}</li>
        ))}
      </ol>
      {pr !== null && (
        <span className={styles.source}>
          PR <span className="data-muted">#{pr}</span> 보고에서
        </span>
      )}
    </div>
  );
}
