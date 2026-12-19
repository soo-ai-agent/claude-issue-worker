import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import type { SettingsFile } from "@/api/settings";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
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

function PatchView({ file }: { file: ChangedFile }): JSX.Element {
  return (
    <details className={styles.file} open>
      <summary className={styles.fileHead}>
        <span className={styles.name}>{file.filename}</span>
        <span className={styles.add}>+{file.additions}</span>
        <span className={styles.remove}>−{file.deletions}</span>
      </summary>
      {file.patch === undefined
        ? <p className={styles.noPatch}>바이너리이거나 변경이 커서 GitHub 이 내용을 보내지 않았어요.</p>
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
    return <p>아직 {workspace.branch} 브랜치가 없어요. 대화에서 첫 요청을 보내면 만들어져요.</p>;
  }
  return (
    <>
      <p className={styles.summary}><code>{base}</code> 에서 <code>{workspace.branch}</code> 까지 바뀐 파일 <span className={styles.count}>{changesQuery.data.length}개</span>예요.</p>
      {changesQuery.data.map((file: ChangedFile) => <PatchView key={file.filename} file={file} />)}
    </>
  );
}
