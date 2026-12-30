// 작업 하나를 여는 화면의 틀. 작업 이름과 탭을 보여 주고, 그 아래에 고른 탭의 화면을 끼운다
import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, useParams } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { getWorkspacePath, WORKSPACE_PATH } from "@/config/paths";
import { workspacesOptions } from "@/lib/github/workspace";
import styles from "@/features/workspace/components/workspace-frame/workspace-frame.module.css";

export function WorkspaceLayout() {
  const workspaceName = useParams().workspaceName ?? "";
  const workspacesQuery = useQuery(workspacesOptions());
  if (workspacesQuery.isPending) {
    return <QueryLoading />;
  }
  if (workspacesQuery.isLoadingError) {
    return <QueryErrorNotice error={workspacesQuery.error} />;
  }
  const workspace = workspacesQuery.data.find((item) => item.name === workspaceName);
  if (workspace === undefined) {
    return <NotInList workspaceName={workspaceName} />;
  }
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
      <SubMenu
        items={[
          { to: getWorkspacePath(workspace.name, "chat"), label: "대화" },
          { to: getWorkspacePath(workspace.name, "files"), label: "파일" },
          { to: getWorkspacePath(workspace.name, "changes"), label: "변경분" },
        ]}
      />
      {/* 탭 화면은 이 작업을 useOutletContext 로 꺼내 쓴다 */}
      <Outlet context={workspace} />
    </>
  );
}

function NotInList({ workspaceName }: { workspaceName: string }) {
  return (
    <section>
      <PageHeader
        title="대화로 작업"
        description="이슈 없이 Claude 와 대화하며 브랜치에서 바로 고쳐요. PR, 테스트, 리뷰는 없어요. 검사까지 맡기려면 새 이슈를 써요."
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
