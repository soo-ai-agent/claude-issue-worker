import {
  type UseMutationResult,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import tableStyles from "@/components/ui/data-table.module.css";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { getWorkspacePath, NEW_ISSUE_PATH } from "@/config/paths";
import { WorkspaceHeader } from "@/features/workspace/components/workspace-header";
import { RegisterWorkspaceForm } from "@/features/workspace/components/workspace-list/register-workspace-form";
import { getBaseBranch } from "@/features/workspace/utils/workspace";
import { repositoryOptions } from "@/lib/github/repository";
import { settingsFileOptions } from "@/lib/github/settings";
import { removeWorkspace, workspacesOptions } from "@/lib/github/workspace";
import type { Workspace } from "@/types/shared";

export function WorkspaceListRoute() {
  const workspacesQuery = useQuery(workspacesOptions());
  const repositoryQuery = useQuery(repositoryOptions());
  const settingsQuery = useQuery(settingsFileOptions());
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: removeWorkspace,
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspacesOptions().queryKey }),
  });
  // 설정을 읽지 못해도 폼은 그린다. 다시 받는 동안 떼면 적던 글이 사라진다
  if (workspacesQuery.isPending || repositoryQuery.isPending || !settingsQuery.isFetched) {
    return <QueryLoading />;
  }
  if (workspacesQuery.isLoadingError) {
    return <QueryErrorNotice error={workspacesQuery.error} />;
  }
  if (repositoryQuery.isLoadingError) {
    return <QueryErrorNotice error={repositoryQuery.error} />;
  }
  const defaultBranch = repositoryQuery.data.default_branch;
  const baseBranch = getBaseBranch(settingsQuery.data?.values, defaultBranch);
  return (
    <section>
      <WorkspaceHeader>
        <Link className="button" to={NEW_ISSUE_PATH}>
          새 이슈 맡기기
        </Link>
      </WorkspaceHeader>
      <Section title="등록한 작업" card={false}>
        {workspacesQuery.data.length === 0 ? (
          <EmptyState title="아직 등록한 작업이 없어요." description="아래에서 등록해 주세요." />
        ) : (
          <div className={tableStyles.scroll}>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th scope="col">이름</th>
                  <th scope="col">브랜치</th>
                  <th scope="col">폴더</th>
                  <th scope="col">
                    <span className="sr-only">동작</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {workspacesQuery.data.map((workspace) => (
                  <WorkspaceRow key={workspace.name} workspace={workspace} remove={remove} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {remove.isError && <QueryErrorNotice error={remove.error} />}
      </Section>
      <Section title="작업 등록" description="이름만 적어도 돼요." card={false}>
        <RegisterWorkspaceForm defaultBranch={defaultBranch} baseBranch={baseBranch} />
      </Section>
    </section>
  );
}

interface WorkspaceRowProps {
  workspace: Workspace;
  remove: UseMutationResult<void, Error, string>;
}

function WorkspaceRow({ workspace, remove }: WorkspaceRowProps) {
  return (
    <tr>
      <td>
        <Link className={tableStyles.title} to={getWorkspacePath(workspace.name, "chat")}>
          {workspace.name}
        </Link>
      </td>
      <td>
        <span className={tableStyles.code}>{workspace.branch}</span>
      </td>
      <td>
        {workspace.folder === "" ? (
          <span className={tableStyles.muted}>저장소 전체</span>
        ) : (
          <span className={tableStyles.code}>{workspace.folder}</span>
        )}
      </td>
      <td>
        <div className={tableStyles.actions}>
          <Link to={getWorkspacePath(workspace.name, "chat")}>대화 열기</Link>
          <RemoveButton workspace={workspace} remove={remove} />
        </div>
      </td>
    </tr>
  );
}

function RemoveButton({ workspace, remove }: WorkspaceRowProps) {
  const [isAsking, setIsAsking] = useState(false);

  function closeConfirm() {
    setIsAsking(false);
  }

  return (
    <>
      <Button data-variant="danger" disabled={remove.isPending} onClick={() => setIsAsking(true)}>
        목록에서 빼기
      </Button>
      {isAsking && (
        <ConfirmDialog
          title={`${workspace.name} 작업을 목록에서 뺄까요?`}
          confirmLabel="빼기"
          isPending={remove.isPending}
          onConfirm={() => remove.mutate(workspace.name, { onSettled: closeConfirm })}
          onClose={closeConfirm}
        >
          <p>
            목록에서만 빠져요. {workspace.branch} 브랜치와 지난 대화 기록은 지우지 않아서, 같은
            이름으로 다시 등록하면 이어서 볼 수 있어요.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
