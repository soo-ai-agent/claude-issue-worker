import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { WORKSPACE_PATH, workspacePath } from "@/config/paths";
import { useWorkspaceFrame, type WorkspaceFrameView } from "@/features/workspace/hooks/use-workspace-frame";
import type { Workspace } from "@/types/workspace";
import styles from "./workspace-frame.module.css";

const WORKSPACE_TABS: readonly (readonly [string, string])[] = [
  ["chat", "대화"],
  ["files", "파일"],
  ["changes", "변경분"],
];

interface WorkspaceFrameProps {
  // 주소에 적힌 작업 공간 이름
  readonly workspaceName: string;
  // 작업 공간이 목록에 있을 때만 그리는 탭 내용. 찾은 작업 공간을 받는다
  readonly children: (workspace: Workspace) => ReactNode;
}

/**
 * 작업 공간 하나의 틀입니다. 주소의 작업 공간이 목록에 있는지 확인하고, 있으면 이름과 탭을 그린 뒤 탭 내용을 그려요.
 *
 * 탭 내용이 목록을 다시 받지 않게 찾은 작업 공간을 children 에 넘깁니다. 탭마다 따로 받으면 탭을 오갈 때마다 요청이 늘어요.
 */
export function WorkspaceFrame({workspaceName, children}: WorkspaceFrameProps): JSX.Element {
  const view: WorkspaceFrameView = useWorkspaceFrame(workspaceName);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.status === "missing") {
    return (
      <section>
        <PageHeader title="대화로 작업" description="이슈 없이 Claude 와 대화하며 브랜치에서 바로 고쳐요. PR, 테스트, 리뷰는 없어요." />
        <EmptyState
          title="목록에 없는 작업이에요."
          description={<><code>{workspaceName}</code> 작업이 목록에서 빠졌거나 주소가 틀렸을 수 있어요.</>}
          action={<Link className="button" data-variant="primary" to={WORKSPACE_PATH}>작업 목록으로</Link>}
        />
      </section>
    );
  }
  const workspace: Workspace = view.workspace;
  const items: SubMenuItem[] = WORKSPACE_TABS.map(([tab, label]: readonly [string, string]): SubMenuItem => {
    return { to: workspacePath(workspace.name, tab), label: label };
  });
  return (
    <>
      <div className={styles.titleRow}>
        <Link className={styles.back} to={WORKSPACE_PATH} aria-label="작업 목록으로">
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2>{workspace.name}</h2>
        <span className={styles.meta}>
          <span>브랜치 <code>{workspace.branch}</code></span>
          <span>폴더 {workspace.folder === "" ? "저장소 전체" : <code>{workspace.folder}</code>}</span>
        </span>
      </div>
      <SubMenu items={items} />
      {children(workspace)}
    </>
  );
}
