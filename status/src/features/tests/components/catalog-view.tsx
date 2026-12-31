import type { JSX } from "react";
import { FileGroups, Steps } from "@/features/tests/components/catalog-files";
import catalogStyles from "@/features/tests/components/test-catalog.module.css";
import styles from "@/features/tests/components/tests.module.css";
import { type Catalog, type ReportStep, splitSteps, type CatalogFile, type CatalogTest } from "@/features/tests/utils/test-catalog";
import baseStyles from "@/components/ui/base.module.css";

interface CatalogViewProps {
  catalog: Catalog;
  fileCount: number;
  triedCount: number;
  missingPaths: string[];
  isStepsPending: boolean;
  isStepsFailed: boolean;
}

export function CatalogView({ catalog, fileCount, triedCount, missingPaths, isStepsPending, isStepsFailed }: CatalogViewProps): JSX.Element {
  const testFiles: CatalogFile[] = catalog.files.filter((file: CatalogFile): boolean => file.tests.length > 0);
  const otherFiles: CatalogFile[] = catalog.files.filter((file: CatalogFile): boolean => file.tests.length === 0);
  const tests: CatalogTest[] = testFiles.flatMap((file: CatalogFile): CatalogTest[] => file.tests);
  const readCount: number = catalog.files.length;

  return (
    <div className={styles.page}>
      <p className={styles.headline}>
        <span>
          {readCount < fileCount ? (
            <>
              테스트 경로의 파일 <strong className={baseStyles.data}>{fileCount}</strong>개 가운데 <strong className={baseStyles.data}>{readCount}</strong>개만 읽었어요. 그 안에{" "}
            </>
          ) : (
            <></>
          )}
          테스트 파일 <strong className={baseStyles.data}>{testFiles.length}</strong>개, 테스트 <strong className={baseStyles.data}>{tests.length}</strong>개
        </span>
      </p>
      {fileCount > triedCount ? (
        <p className={styles.muted}>
          파일이 많아 <span className={baseStyles.dataMuted}>{triedCount}</span>개까지만 읽었어요. 나머지 <span className={baseStyles.dataMuted}>{fileCount - triedCount}</span>
          개는 여기에 나오지 않아요.
        </p>
      ) : (
        <></>
      )}
      {missingPaths.length > 0 ? (
        <p className={styles.warn}>
          읽지 못한 파일이 있어요: <span className={baseStyles.data}>{missingPaths.join(", ")}</span>. 잠시 뒤 다시 열어 주세요.
        </p>
      ) : (
        <></>
      )}
      {tests.some((test: CatalogTest): boolean => test.isSkipped) ? <p className={styles.muted}>「건너뜀」은 코드에서 꺼 둔 테스트라 돌지 않아요.</p> : <></>}
      <StepsNote isPending={isStepsPending} isFailed={isStepsFailed} hasSteps={tests.some((test: CatalogTest): boolean => test.steps.length > 0)} />
      <FileGroups files={testFiles} />
      {catalog.unmatched.length > 0 ? <UnmatchedSteps steps={catalog.unmatched} /> : <></>}
      {otherFiles.length > 0 ? (
        <details className={catalogStyles.others}>
          <summary>
            테스트 이름을 읽지 못한 파일 <span className={baseStyles.dataMuted}>{otherFiles.length}</span>개
          </summary>
          <p className={styles.muted}>위의 수에는 넣지 않았어요.</p>
          <ul>
            {otherFiles.map(
              (file: CatalogFile): JSX.Element => (
                <li key={file.path} className={catalogStyles.path}>
                  {file.path}
                </li>
              ),
            )}
          </ul>
        </details>
      ) : (
        <></>
      )}
    </div>
  );
}

interface StepsNoteProps {
  isPending: boolean;
  isFailed: boolean;
  hasSteps: boolean;
}

function StepsNote({ isPending, isFailed, hasSteps }: StepsNoteProps): JSX.Element {
  if (isPending) {
    return <p className={styles.muted}>「하는 일」을 읽는 중이에요…</p>;
  }
  if (isFailed) {
    return <p className={styles.warn}>「하는 일」을 읽지 못한 보고가 있어요. 잠시 뒤 다시 열어 주세요.</p>;
  }
  if (!hasSteps) {
    return <p className={styles.muted}>테스트가 「하는 일」은 테스터가 테스트를 새로 쓰거나 고칠 때 적어요. 아직 적힌 것이 없어요.</p>;
  }
  return <></>;
}

function UnmatchedSteps({ steps }: { steps: ReportStep[] }): JSX.Element {
  return (
    <details className={catalogStyles.others}>
      <summary>
        테스트 이름과 맞지 않은 설명 <span className={baseStyles.dataMuted}>{steps.length}</span>개
      </summary>
      <p className={styles.muted}>테스터가 보고에 적었지만 위 테스트와 이름이 맞지 않아 붙이지 못한 설명이에요.</p>
      <ul className={`${catalogStyles.file} ${catalogStyles.tests}`}>
        {steps.map(
          (step: ReportStep, index: number): JSX.Element => (
            <li key={index} className={catalogStyles.test}>
              <p className={catalogStyles.name}>{step.name}</p>
              <Steps steps={splitSteps(step)} pr={step.pr} />
            </li>
          ),
        )}
      </ul>
    </details>
  );
}
