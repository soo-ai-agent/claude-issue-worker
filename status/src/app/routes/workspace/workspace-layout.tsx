import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link, Outlet, useParams } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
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
    return (
      <section>
        <PageHeader title="대화로 작업" description="이슈 없이 Claude 와 대화하며 브랜치 하나에서 바로 고쳐요. PR 은 만들지 않고 테스터와 리뷰어도 돌지 않아요." />
        <EmptyState
          title="목록에 없는 작업이에요."
          description={<><code>{params.workspaceName}</code> 작업이 목록에서 빠졌거나 주소가 틀렸을 수 있어요. 목록에서 다시 고르거나 등록해 주세요.</>}
          action={<Link className="button" data-variant="primary" to={WORKSPACE_PATH}>작업 목록으로</Link>}
        />
      </section>
    );
  }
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
      <p className={styles.description}>대화로 Claude 에게 일을 시키고, 파일 탭에서 지금 내용을, 변경분 탭에서 바뀐 줄을 확인해요.</p>
      <SubMenu items={items} />
      <Outlet context={workspace} />
    </>
  );
}
