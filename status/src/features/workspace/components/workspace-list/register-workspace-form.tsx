import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import formStyles from "@/components/ui/form.module.css";
import { findWorkspaceProblem } from "@/features/workspace/utils/workspace";
import { addWorkspace, workspacesOptions } from "@/lib/github/workspace";
import styles from "./register-workspace-form.module.css";

interface RegisterWorkspaceFormProps {
  defaultBranch: string;
  baseBranch: string;
}

export function RegisterWorkspaceForm({ defaultBranch, baseBranch }: RegisterWorkspaceFormProps) {
  const [name, setName] = useState("");
  const [branch, setBranch] = useState("");
  const [folder, setFolder] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const register = useMutation({
    mutationFn: addWorkspace,
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspacesOptions().queryKey }),
  });
  const cleanName = name.trim();

  // 등록하는 사이에 적은 다음 작업은 남긴다
  function clearRegistered() {
    setName((now) => (now === name ? "" : now));
    setBranch((now) => (now === branch ? "" : now));
    setFolder((now) => (now === folder ? "" : now));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workspace = {
      name: cleanName,
      branch: branch.trim() || `workspace/${cleanName}`,
      folder: folder.trim(),
    };
    const foundProblem = findWorkspaceProblem(workspace, defaultBranch, baseBranch);
    setProblem(foundProblem);
    if (foundProblem === null) {
      register.mutate(workspace, { onSuccess: clearRegistered });
    }
  }

  return (
    <form className={formStyles.form} onSubmit={submit} aria-label="작업 등록">
      <label className={formStyles.field}>
        이름
        <input
          required
          placeholder="web"
          autoComplete="off"
          aria-describedby="workspace-name-hint"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <small id="workspace-name-hint">영문 소문자, 숫자, - 로 40자까지 지어요.</small>
      </label>
      <label className={formStyles.field}>
        브랜치 (선택)
        <input
          placeholder={`workspace/${cleanName === "" ? "이름" : cleanName}`}
          autoComplete="off"
          aria-describedby="workspace-branch-hint"
          value={branch}
          onChange={(event) => setBranch(event.target.value)}
        />
        <small id="workspace-branch-hint">
          Claude 가 커밋을 올릴 곳이에요. 기본 브랜치는 쓸 수 없어요.
        </small>
      </label>
      <label className={formStyles.field}>
        폴더 (선택)
        <input
          placeholder="apps/web"
          autoComplete="off"
          aria-describedby="workspace-folder-hint"
          value={folder}
          onChange={(event) => setFolder(event.target.value)}
        />
        <small id="workspace-folder-hint">
          Claude 가 주로 고칠 폴더예요. 비우면 저장소 전체예요.
        </small>
      </label>
      {problem !== null && (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      )}
      {register.isError && <QueryErrorNotice error={register.error} />}
      <div className={formStyles.actions}>
        <Button type="submit" data-variant="primary" disabled={register.isPending}>
          {register.isPending ? "등록하는 중…" : "등록"}
        </Button>
      </div>
    </form>
  );
}
