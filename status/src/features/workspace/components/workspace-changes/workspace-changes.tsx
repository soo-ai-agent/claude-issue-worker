import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { workspacePath } from "@/config/paths";
import { PatchView } from "@/features/workspace/components/workspace-changes/patch-view";
import { useWorkspaceChanges, type WorkspaceChangesView } from "@/features/workspace/hooks/use-workspace-changes";
import type { ChangedFile } from "@/types/changed-file";
import type { Workspace } from "@/types/workspace";
import styles from "./workspace-changes.module.css";

/** 작업 공간의 「변경분」 탭입니다. 기준 브랜치와 견줘 바뀐 파일과 그 내용을 보여 줘요. */
export function WorkspaceChanges({workspace}: { workspace: Workspace }): JSX.Element {
  const view: WorkspaceChangesView = useWorkspaceChanges(workspace);
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "no-branch") {
    return (
      <EmptyState
        title="아직 브랜치가 없어요."
        description="Claude 가 첫 요청을 받을 때 만들어요."
        action={<Link className="button" data-variant="primary" to={workspacePath(workspace.name, "chat")}>대화 열기</Link>}
      />
    );
  }
  return (
    <>
      <p className={styles.summary}>
        기준 브랜치 <code>{view.base}</code> 와 비교해 바뀐 내용이에요.
      </p>
      {view.files.length === 0
        ? (
          <EmptyState
            title="기준 브랜치와 달라진 파일이 없어요."
            description="대화에서 일을 시키면 여기에 쌓여요."
            action={<Link className="button" to={workspacePath(workspace.name, "chat")}>대화 열기</Link>}
          />
        )
        : (
          <>
            <dl className={styles.totals}>
              <div><dt>바뀐 파일</dt><dd>{view.files.length}개</dd></div>
              <div><dt>더한 줄</dt><dd className={styles.add}>+{view.additions}</dd></div>
              <div><dt>뺀 줄</dt><dd className={styles.remove}>−{view.deletions}</dd></div>
            </dl>
            {view.files.map((file: ChangedFile): JSX.Element => <PatchView key={file.filename} file={file} />)}
          </>
        )}
    </>
  );
}
