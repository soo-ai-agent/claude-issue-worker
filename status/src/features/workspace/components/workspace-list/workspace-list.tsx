import type { JSX } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import tableStyles from "@/components/ui/data-table.module.css";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { RegisterWorkspaceForm } from "@/features/workspace/components/workspace-list/register-workspace-form";
import { WorkspaceRow } from "@/features/workspace/components/workspace-list/workspace-row";
import { useWorkspaceList, type WorkspaceListView } from "@/features/workspace/hooks/use-workspace-list";
import type { Workspace } from "@/types/workspace";

/** 「대화로 작업」의 첫 화면입니다. 등록한 작업 공간의 표와 등록 칸을 그려요. */
export function WorkspaceList(): JSX.Element {
  const view: WorkspaceListView = useWorkspaceList();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <section>
      <PageHeader title="대화로 작업" description="이슈 없이 Claude 와 대화하며 브랜치에서 바로 고쳐요. PR, 테스트, 리뷰는 없어요.">
        {null}
      </PageHeader>
      <Section title="등록한 작업" card={false}>
        {view.workspaces.length === 0
          ? <EmptyState title="아직 등록한 작업이 없어요." description="아래에서 등록해 주세요." />
          : (
            <div className={tableStyles.scroll}>
              <table className={tableStyles.table}>
                <thead>
                  <tr>
                    <th scope="col">이름</th>
                    <th scope="col">브랜치</th>
                    <th scope="col">폴더</th>
                    <th scope="col"><span className="sr-only">동작</span></th>
                  </tr>
                </thead>
                <tbody>
                  {view.workspaces.map((workspace: Workspace): JSX.Element => <WorkspaceRow key={workspace.name} workspace={workspace} change={view.change} />)}
                </tbody>
              </table>
            </div>
          )}
        {view.change.remove.isError ? <QueryErrorNotice error={view.change.remove.error} /> : <></>}
      </Section>
      <Section title="작업 등록" description="이름만 적어도 돼요." card={false}>
        <RegisterWorkspaceForm defaultBranch={view.defaultBranch} baseBranch={view.baseBranch} change={view.change} />
      </Section>
    </section>
  );
}
