import type { ChangeEvent, JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import formStyles from "@/components/ui/form.module.css";
import type { ChangeWorkspaces } from "@/features/workspace/hooks/use-change-workspaces";
import { type RegisterWorkspaceForm as RegisterForm, useRegisterWorkspaceForm } from "@/features/workspace/hooks/use-register-workspace-form";
import { branchPlaceholder } from "@/features/workspace/utils/workspace-form";
import styles from "./register-workspace-form.module.css";

interface RegisterWorkspaceFormProps {
  readonly defaultBranch: string;
  readonly baseBranch: string;
  readonly change: ChangeWorkspaces;
}

/** 작업 공간을 등록하는 칸입니다. 이름만 적어도 돼요. */
export function RegisterWorkspaceForm({defaultBranch, baseBranch, change}: RegisterWorkspaceFormProps): JSX.Element {
  const form: RegisterForm = useRegisterWorkspaceForm(defaultBranch, baseBranch, change);
  return (
    <form className={formStyles.form} onSubmit={form.submit} aria-label="작업 등록">
      <label className={formStyles.field}>
        이름
        <input
          required
          placeholder="web"
          autoComplete="off"
          aria-describedby="workspace-name-hint"
          value={form.name}
          onChange={(event: ChangeEvent<HTMLInputElement>): void => form.changeName(event.target.value)}
        />
        <small id="workspace-name-hint">영문 소문자, 숫자, - 로 40자까지 지어요.</small>
      </label>
      <label className={formStyles.field}>
        브랜치 (선택)
        <input
          placeholder={branchPlaceholder(form.name)}
          autoComplete="off"
          aria-describedby="workspace-branch-hint"
          value={form.branch}
          onChange={(event: ChangeEvent<HTMLInputElement>): void => form.changeBranch(event.target.value)}
        />
        <small id="workspace-branch-hint">Claude 가 커밋을 올릴 곳이에요. 기본 브랜치는 쓸 수 없어요.</small>
      </label>
      <label className={formStyles.field}>
        폴더 (선택)
        <input
          placeholder="apps/web"
          autoComplete="off"
          aria-describedby="workspace-folder-hint"
          value={form.folder}
          onChange={(event: ChangeEvent<HTMLInputElement>): void => form.changeFolder(event.target.value)}
        />
        <small id="workspace-folder-hint">Claude 가 주로 고칠 폴더예요. 비우면 저장소 전체예요.</small>
      </label>
      {form.problem === null ? <></> : <p className={styles.problem} role="alert">{form.problem}</p>}
      {change.register.isError ? <QueryErrorNotice error={change.register.error} /> : <></>}
      <div className={formStyles.actions}>
        <Button type="submit" data-variant="primary" disabled={change.register.isPending}>
          {change.register.isPending ? "등록하는 중…" : "등록"}
        </Button>
      </div>
    </form>
  );
}
