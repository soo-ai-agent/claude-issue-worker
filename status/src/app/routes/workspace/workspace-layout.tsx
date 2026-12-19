import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link, Outlet, useParams } from "react-router-dom";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Icon, IconName } from "@/components/ui/icon";
import { WORKSPACE_PATH, workspacePath } from "@/config/dashboard";
import { useGetWorkspaces } from "@/features/workspace/hooks/use-get-workspaces";
import type { Workspace } from "@/features/workspace/types/workspace";
import styles from "@styles/app/routes/workspace/workspace-layout.module.css";

const WORKSPACE_TABS: readonly (readonly [string, string])[] = [
  ["chat", "대화"],
  ["files", "파일"],
  ["changes", "변경분"],
];

export function WorkspaceLayout(): JSX.Element {
  const params = useParams();
  const workspacesQuery: UseQueryResult<readonly Workspace[], Error> = useGetWorkspaces();
  if (workspacesQuery.isPending) {
    return <QueryLoading />;
  }
  if (workspacesQuery.isLoadingError) {
    return <QueryErrorNotice error={workspacesQuery.error} />;
  }
  const workspace: Workspace | undefined = workspacesQuery.data.find((found: Workspace) => found.name === params.workspaceName);
  if (workspace === undefined) {
    return <p>등록하지 않은 작업 공간이에요. <Link to={WORKSPACE_PATH}>작업 공간 목록</Link>에서 등록해 주세요.</p>;
  }
  const items: SubMenuItem[] = WORKSPACE_TABS.map(([tab, label]: readonly [string, string]): SubMenuItem => {
    return { to: workspacePath(workspace.name, tab), label: label };
  });
  return (
    <>
      <div className={styles.titleRow}>
        <Link className={styles.back} to={WORKSPACE_PATH} aria-label="작업 공간 목록으로">
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2>{workspace.name}</h2>
        <span className={styles.meta}>
          <span>브랜치 <code>{workspace.branch}</code></span>
          {workspace.folder === "" ? null : <span>폴더 <code>{workspace.folder}</code></span>}
        </span>
      </div>
      <SubMenu items={items} />
      <Outlet context={workspace} />
    </>
  );
}
