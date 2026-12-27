// 테스트 목록의 몸통. 몇 개를 읽었는지 적고, 테스트 파일과 짝을 찾지 못한 것을 늘어놓는다
import catalogStyles from "@/features/tests/components/test-catalog.module.css";
import styles from "@/features/tests/components/tests.module.css";
import { type Catalog, type ReportStep, splitSteps } from "@/features/tests/utils/test-catalog";
import { FileGroups, Steps } from "@/pages/tests/catalog-files";

interface CatalogViewProps {
  catalog: Catalog;
  // 테스트 경로에 맞는 파일의 수
  fileCount: number;
  // 그 가운데 읽어 본 파일의 수. 파일이 많으면 상한까지만 읽는다
  triedCount: number;
  missingPaths: string[];
  isStepsPending: boolean;
  isStepsFailed: boolean;
}

export function CatalogView({
  catalog,
  fileCount,
  triedCount,
  missingPaths,
  isStepsPending,
  isStepsFailed,
}: CatalogViewProps) {
  const testFiles = catalog.files.filter((file) => file.tests.length > 0);
  const otherFiles = catalog.files.filter((file) => file.tests.length === 0);
  const tests = testFiles.flatMap((file) => file.tests);
  const readCount = catalog.files.length;

  return (
    <div className={styles.page}>
      <p className={styles.headline}>
        <span>
          {readCount < fileCount && (
            <>
              테스트 경로의 파일 <strong className="data">{fileCount}</strong>개 가운데{" "}
              <strong className="data">{readCount}</strong>개만 읽었어요. 그 안에{" "}
            </>
          )}
          테스트 파일 <strong className="data">{testFiles.length}</strong>개, 테스트{" "}
          <strong className="data">{tests.length}</strong>개
        </span>
      </p>
      {fileCount > triedCount && (
        <p className={styles.muted}>
          파일이 많아 <span className="data-muted">{triedCount}</span>개까지만 읽었어요. 나머지{" "}
          <span className="data-muted">{fileCount - triedCount}</span>
          개는 여기에 나오지 않아요.
        </p>
      )}
      {missingPaths.length > 0 && (
        <p className={styles.warn}>
          읽지 못한 파일이 있어요: <span className="data">{missingPaths.join(", ")}</span>. 잠시 뒤
          다시 열어 주세요.
        </p>
      )}
      {tests.some((test) => test.isSkipped) && (
        <p className={styles.muted}>「건너뜀」은 코드에서 꺼 둔 테스트라 돌지 않아요.</p>
      )}
      <StepsNote
        isPending={isStepsPending}
        isFailed={isStepsFailed}
        hasSteps={tests.some((test) => test.steps.length > 0)}
      />
      <FileGroups files={testFiles} />
      {catalog.unmatched.length > 0 && <UnmatchedSteps steps={catalog.unmatched} />}
      {otherFiles.length > 0 && (
        <details className={catalogStyles.others}>
          <summary>
            테스트 이름을 읽지 못한 파일 <span className="data-muted">{otherFiles.length}</span>개
          </summary>
          <p className={styles.muted}>위의 수에는 넣지 않았어요.</p>
          <ul>
            {otherFiles.map((file) => (
              <li key={file.path} className={catalogStyles.path}>
                {file.path}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

interface StepsNoteProps {
  isPending: boolean;
  isFailed: boolean;
  hasSteps: boolean;
}

// 「하는 일」이 왜 안 보이는지 알려 준다
function StepsNote({ isPending, isFailed, hasSteps }: StepsNoteProps) {
  if (isPending) {
    return <p className={styles.muted}>「하는 일」을 읽는 중이에요…</p>;
  }
  if (isFailed) {
    return (
      <p className={styles.warn}>
        「하는 일」을 읽지 못한 보고가 있어요. 잠시 뒤 다시 열어 주세요.
      </p>
    );
  }
  if (!hasSteps) {
    return (
      <p className={styles.muted}>
        테스트가 「하는 일」은 테스터가 테스트를 새로 쓰거나 고칠 때 적어요. 아직 적힌 것이 없어요.
      </p>
    );
  }
  return null;
}

// 보고에는 있지만 어느 테스트의 것인지 찾지 못한 설명
function UnmatchedSteps({ steps }: { steps: ReportStep[] }) {
  return (
    <details className={catalogStyles.others}>
      <summary>
        테스트 이름과 맞지 않은 설명 <span className="data-muted">{steps.length}</span>개
      </summary>
      <p className={styles.muted}>
        테스터가 보고에 적었지만 위 테스트와 이름이 맞지 않아 붙이지 못한 설명이에요.
      </p>
      <ul className={`${catalogStyles.file} ${catalogStyles.tests}`}>
        {steps.map((step, index) => (
          <li key={index} className={catalogStyles.test}>
            <p className={catalogStyles.name}>{step.name}</p>
            <Steps steps={splitSteps(step)} pr={step.pr} />
          </li>
        ))}
      </ul>
    </details>
  );
}
