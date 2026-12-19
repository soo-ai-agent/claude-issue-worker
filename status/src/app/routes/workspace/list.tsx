import type { UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { workspacePath } from "@/config/dashboard";
import type { SettingsFile } from "@/api/settings";
import { useGetRepository } from "@/features/settings/hooks/use-get-repository";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { type ChangeWorkspaces, useChangeWorkspaces } from "@/features/workspace/hooks/use-change-workspaces";
import { useGetWorkspaces } from "@/features/workspace/hooks/use-get-workspaces";
import type { Workspace } from "@/features/workspace/types/workspace";
import { workspaceProblem } from "@/features/workspace/utils/workspace";
import type { Repository } from "@/types/github";
import formStyles from "@styles/app/routes/form.module.css";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/app/routes/workspace/list.module.css";

interface RegisterFormProps {
  readonly defaultBranch: string;
  readonly baseBranch: string;
  readonly change: ChangeWorkspaces;
}

function RegisterForm({ defaultBranch, baseBranch, change }: RegisterFormProps): JSX.Element {
  const [name, setName] = useState<string>("");
  const [branch, setBranch] = useState<string>("");
  const [folder, setFolder] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const workspace: Workspace = { name: name.trim(), branch: branch.trim() || `workspace/${name.trim()}`, folder: folder.trim() };
    const found: string | null = workspaceProblem(workspace, defaultBranch, baseBranch);
    setProblem(found);
    if (found === null) {
      change.register.mutate(workspace, { onSuccess: (): void => setName("") });
    }
  }

  return (
    <form className={formStyles.form} onSubmit={submit} aria-label="작업 공간 등록">
      <label className={formStyles.field}>
        이름
        <input
          required
          placeholder="web"
          autoComplete="off"
          aria-describedby="workspace-name-hint"
          value={name}
          onChange={(event): void => setName(event.target.value)}
        />
        <small id="workspace-name-hint">영문 소문자, 숫자, - 로 40자까지 지어요. 대화 기록 폴더 이름으로도 써요.</small>
      </label>
      <label className={formStyles.field}>
        브랜치 (선택)
        <input
          placeholder={name.trim() === "" ? "workspace/이름" : `workspace/${name.trim()}`}
          autoComplete="off"
          aria-describedby="workspace-branch-hint"
          value={branch}
          onChange={(event): void => setBranch(event.target.value)}
        />
        <small id="workspace-branch-hint">Claude 가 커밋을 올릴 브랜치예요. 비우면 workspace/이름 으로 만들어요. 기본 브랜치는 쓸 수 없어요.</small>
      </label>
      <label className={formStyles.field}>
        폴더 (선택)
        <input
          placeholder="apps/web"
          autoComplete="off"
          aria-describedby="workspace-folder-hint"
          value={folder}
          onChange={(event): void => setFolder(event.target.value)}
        />
        <small id="workspace-folder-hint">파일 탭에 보일 범위예요. Claude 에게는 이 폴더 위주로 고치라고 알려 줘요. 비우면 저장소 전체예요.</small>
      </label>
      {problem === null ? null : <p className={styles.problem} role="alert">{problem}</p>}
      {change.register.isError ? <QueryErrorNotice error={change.register.error} /> : null}
      <div className={formStyles.actions}>
        <button type="submit" data-variant="primary" disabled={change.register.isPending}>
          {change.register.isPending ? "등록하는 중…" : "등록"}
        </button>
      </div>
    </form>
  );
}

function RemoveButton({ workspace, change }: { workspace: Workspace; change: ChangeWorkspaces }): JSX.Element {
  const [isAsking, setIsAsking] = useState<boolean>(false);
  return (
    <>
      <button type="button" data-variant="danger" disabled={change.remove.isPending} onClick={(): void => setIsAsking(true)}>
        목록에서 빼기
      </button>
      {isAsking
        ? (
          <ConfirmDialog
            title={`${workspace.name} 작업 공간을 목록에서 뺄까요?`}
            confirmLabel="빼기"
            isPending={change.remove.isPending}
            onConfirm={(): void => change.remove.mutate(workspace.name, { onSettled: (): void => setIsAsking(false) })}
            onClose={(): void => setIsAsking(false)}
          >
            <p>목록에서만 빠져요. {workspace.branch} 브랜치와 지난 대화 기록은 지우지 않아서, 같은 이름으로 다시 등록하면 이어서 볼 수 있어요.</p>
          </ConfirmDialog>
        )
        : null}
    </>
  );
}

export function WorkspaceListRoute(): JSX.Element {
  const workspacesQuery: UseQueryResult<readonly Workspace[], Error> = useGetWorkspaces();
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const change: ChangeWorkspaces = useChangeWorkspaces();
  if (workspacesQuery.isPending || repositoryQuery.isPending || settingsQuery.isPending) {
    return <QueryLoading />;
  }
  if (workspacesQuery.isLoadingError) {
    return <QueryErrorNotice error={workspacesQuery.error} />;
  }
  if (repositoryQuery.isLoadingError) {
    return <QueryErrorNotice error={repositoryQuery.error} />;
  }

  return (
    <section>
      <PageHeader
        title="작업 공간"
        description="이슈를 만들지 않고 Claude 에게 바로 일을 시키는 곳이에요. 브랜치와 폴더를 하나 등록하고, 그 안에서 대화로 요청해요."
      >
        {null}
      </PageHeader>
      <Section
        title="등록한 작업 공간"
        description="이름을 누르면 그 작업 공간의 대화가 열려요."
        card={false}
      >
        {workspacesQuery.data.length === 0
          ? (
            <EmptyState
              title="아직 등록한 작업 공간이 없어요."
              description="아래 「작업 공간 등록」에서 이름만 적고 등록해 보세요. 등록하면 대화, 파일, 변경분을 한곳에서 볼 수 있어요."
            />
          )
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
                  {workspacesQuery.data.map((workspace: Workspace) => (
                    <tr key={workspace.name}>
                      <td><Link className={tableStyles.title} to={workspacePath(workspace.name, "chat")}>{workspace.name}</Link></td>
                      <td><span className={tableStyles.code}>{workspace.branch}</span></td>
                      <td>
                        {workspace.folder === ""
                          ? <span className={tableStyles.muted}>저장소 전체</span>
                          : <span className={tableStyles.code}>{workspace.folder}</span>}
                      </td>
                      <td>
                        <div className={tableStyles.actions}>
                          <RemoveButton workspace={workspace} change={change} />
                          <Link to={workspacePath(workspace.name, "chat")}>대화 열기</Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        {change.remove.isError ? <QueryErrorNotice error={change.remove.error} /> : null}
      </Section>
      <Section
        title="작업 공간 등록"
        description="Claude 가 일할 브랜치와 폴더를 정해요. 이름만 적어도 돼요."
        card={false}
      >
        <RegisterForm
          defaultBranch={repositoryQuery.data.default_branch}
          baseBranch={settingsQuery.data?.values.CLAUDE_BASE_BRANCH || repositoryQuery.data.default_branch}
          change={change}
        />
      </Section>
    </section>
  );
}
