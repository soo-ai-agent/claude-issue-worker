import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link, useOutletContext } from "react-router-dom";

import type { SettingsFile } from "@/api/settings";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { workspacePath } from "@/config/dashboard";
import { useGetRepository } from "@/features/settings/hooks/use-get-repository";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { useGetChanges } from "@/features/workspace/hooks/use-get-changes";
import type { ChangedFile, Workspace } from "@/features/workspace/types/workspace";
import type { Repository } from "@/types/github";
import styles from "@styles/app/routes/workspace/changes.module.css";

function lineKind(line: string): string {
  if (line.startsWith("@@")) {
    return "hunk";
  }
  if (line.startsWith("+")) {
    return "add";
  }
  if (line.startsWith("-")) {
    return "remove";
  }
  return "same";
}

// GitHub compare 의 파일 상태를 누구나 알아볼 말로 바꾼다. 모르는 상태는 그대로 보인다
const FILE_STATUS_LABELS: Readonly<Record<string, string>> = {
  added: "새 파일",
  removed: "지움",
  modified: "고침",
  renamed: "이름 바꿈",
  copied: "복사",
  changed: "고침",
};

function PatchView({ file }: { file: ChangedFile }): JSX.Element {
  return (
    <details className={styles.file} open>
      <summary className={styles.fileHead}>
        <span className={styles.kind} data-status={file.status}>{FILE_STATUS_LABELS[file.status] ?? file.status}</span>
        <span className={styles.name}>{file.filename}</span>
        <span className={styles.add} aria-label={`${file.additions}줄 더함`}>+{file.additions}</span>
        <span className={styles.remove} aria-label={`${file.deletions}줄 뺌`}>−{file.deletions}</span>
      </summary>
      {file.patch === undefined
        ? <p className={styles.noPatch}>그림 같은 글이 아닌 파일이거나 바뀐 양이 너무 커서 GitHub 이 내용을 보여 주지 않아요.</p>
        : (
          <pre className={styles.patch}>
            {file.patch.split("\n").map((line: string, index: number) => (
              <span key={index} className={styles.line} data-kind={lineKind(line)}>{line}{"\n"}</span>
            ))}
          </pre>
        )}
    </details>
  );
}

export function WorkspaceChangesRoute(): JSX.Element {
  const workspace: Workspace = useOutletContext<Workspace>();
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const base: string | null = repositoryQuery.data === undefined || settingsQuery.isPending
    ? null
    : settingsQuery.data?.values.CLAUDE_BASE_BRANCH || repositoryQuery.data.default_branch;
  const changesQuery: UseQueryResult<readonly ChangedFile[] | null, Error> = useGetChanges(base, workspace.branch);
  if (repositoryQuery.isLoadingError) {
    return <QueryErrorNotice error={repositoryQuery.error} />;
  }
  if (changesQuery.isLoadingError) {
    return <QueryErrorNotice error={changesQuery.error} />;
  }
  if (base === null || changesQuery.isPending) {
    return <QueryLoading />;
  }
  if (changesQuery.data === null) {
    return (
      <EmptyState
        title="아직 브랜치가 없어요."
        description={<><code>{workspace.branch}</code> 브랜치는 Claude 가 첫 요청을 받을 때 만들어요. 그 뒤로 고친 내용이 여기에 모여요.</>}
        action={<Link className="button" data-variant="primary" to={workspacePath(workspace.name, "chat")}>대화 열기</Link>}
      />
    );
  }
  const files: readonly ChangedFile[] = changesQuery.data;
  const additions: number = files.reduce((sum: number, file: ChangedFile) => sum + file.additions, 0);
  const deletions: number = files.reduce((sum: number, file: ChangedFile) => sum + file.deletions, 0);
  return (
    <>
      <p className={styles.summary}>
        기준 브랜치 <code>{base}</code> 와 비교해 <code>{workspace.branch}</code> 에서 바뀐 내용이에요.
      </p>
      {files.length === 0
        ? (
          <EmptyState
            title="기준 브랜치와 달라진 파일이 없어요."
            description="Claude 가 아직 커밋하지 않았거나, 바꾼 내용이 이미 기준 브랜치에 합쳐졌어요. 대화에서 일을 시키면 여기에 쌓여요."
            action={<Link className="button" to={workspacePath(workspace.name, "chat")}>대화 열기</Link>}
          />
        )
        : (
          <>
            <dl className={styles.totals}>
              <div><dt>바뀐 파일</dt><dd>{files.length}개</dd></div>
              <div><dt>더한 줄</dt><dd className={styles.add}>+{additions}</dd></div>
              <div><dt>뺀 줄</dt><dd className={styles.remove}>−{deletions}</dd></div>
            </dl>
            {files.map((file: ChangedFile) => <PatchView key={file.filename} file={file} />)}
          </>
        )}
    </>
  );
}
