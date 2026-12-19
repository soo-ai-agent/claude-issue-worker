import type { UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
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
    <form className={formStyles.form} onSubmit={submit}>
      <label className={formStyles.field}>
        이름
        <input required placeholder="web" value={name} onChange={(event): void => setName(event.target.value)} />
      </label>
      <label className={formStyles.field}>
        브랜치 (비우면 workspace/이름)
        <input value={branch} onChange={(event): void => setBranch(event.target.value)} />
      </label>
      <label className={formStyles.field}>
        폴더 (비우면 저장소 전체 — 파일 탭에 보일 범위이고, Claude 에게는 이 폴더 위주로 고치라고만 알려요)
        <input placeholder="apps/web" value={folder} onChange={(event): void => setFolder(event.target.value)} />
      </label>
      <div className={formStyles.actions}>
        <button type="submit" data-variant="primary" disabled={change.register.isPending}>등록</button>
      </div>
      {problem === null ? null : <p role="alert">{problem}</p>}
      {change.register.isError ? <QueryErrorNotice error={change.register.error} /> : null}
    </form>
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
      <PageHeader title="작업 공간" description="이슈 없이 Claude 에게 바로 일을 시키는 곳이에요. 브랜치와 폴더를 등록해 대화를 나눠요.">{null}</PageHeader>
      {workspacesQuery.data.length === 0
        ? <p>아직 등록한 작업 공간이 없어요. 아래에서 등록해 주세요.</p>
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
                    <td><Link to={workspacePath(workspace.name, "chat")}>{workspace.name}</Link></td>
                    <td>{workspace.branch}</td>
                    <td>{workspace.folder || "저장소 전체"}</td>
                    <td>
                      <div className={tableStyles.actions}>
                        <button
                          type="button"
                          data-variant="danger"
                          disabled={change.remove.isPending}
                          onClick={(): void => change.remove.mutate(workspace.name)}
                        >
                          목록에서 빼기
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      {change.remove.isError ? <QueryErrorNotice error={change.remove.error} /> : null}
      <h3>작업 공간 등록</h3>
      <RegisterForm
        defaultBranch={repositoryQuery.data.default_branch}
        baseBranch={settingsQuery.data?.values.CLAUDE_BASE_BRANCH || repositoryQuery.data.default_branch}
        change={change}
      />
    </section>
  );
}
