import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { WORKSPACE_PATH, getWorkspacePath } from "@/config/paths";
import { useWorkspaceFrame } from "@/features/workspace/hooks/use-workspace-frame";
import type { Workspace } from "@/types/workspace";
import styles from "./workspace-frame.module.css";

const WORKSPACE_TABS: [string, string][] = [
  ["chat", "대화"],
  ["files", "파일"],
  ["changes", "변경분"],
];

interface WorkspaceFrameProps {
  workspaceName: string;
  children: (workspace: Workspace) => ReactNode;
}

export function WorkspaceFrame({ workspaceName, children }: WorkspaceFrameProps) {
  const view = useWorkspaceFrame(workspaceName);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.status === "missing") {
    return (
      <section>
        <PageHeader
          title="대화로 작업"
          description="이슈 없이 Claude 와 대화하며 브랜치에서 바로 고쳐요. PR, 테스트, 리뷰는 없어요."
        />
        <EmptyState
          title="목록에 없는 작업이에요."
          description={
            <>
              <code>{workspaceName}</code> 작업이 목록에서 빠졌거나 주소가 틀렸을 수 있어요.
            </>
          }
          action={
            <Link className="button" data-variant="primary" to={WORKSPACE_PATH}>
              작업 목록으로
            </Link>
          }
        />
      </section>
    );
  }
  const workspace = view.workspace;
  const items = WORKSPACE_TABS.map(([tab, label]): SubMenuItem => {
    return { to: getWorkspacePath(workspace.name, tab), label };
  });
  return (
    <>
      <div className={styles.titleRow}>
        <Link className={styles.back} to={WORKSPACE_PATH} aria-label="작업 목록으로">
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2>{workspace.name}</h2>
        <span className={styles.meta}>
          <span>
            브랜치 <code>{workspace.branch}</code>
          </span>
          <span>
            폴더 {workspace.folder === "" ? "저장소 전체" : <code>{workspace.folder}</code>}
          </span>
        </span>
      </div>
      <SubMenu items={items} />
      {children(workspace)}
    </>
  );
}
