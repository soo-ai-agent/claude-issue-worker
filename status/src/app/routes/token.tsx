import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { useNavigate } from "react-router-dom";

import { saveTokenIfValid } from "@/api/token";
import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { HOME_PATH, REPOSITORY } from "@/config/dashboard";
import { githubTokenUrl, looksLikeGithubToken } from "@/features/dashboard/utils/key-links";
import { loadToken, removeToken } from "@/lib/token";
import styles from "@styles/app/routes/form.module.css";

export function TokenRoute(): JSX.Element {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  const navigate: ReturnType<typeof useNavigate> = useNavigate();
  const [token, setToken] = useState<string>("");
  const [hasToken, setHasToken] = useState<boolean>(() => loadToken() !== "");
  const [isRemoving, setIsRemoving] = useState<boolean>(false);

  const saveMutation: UseMutationResult<void, Error, string> = useMutation({
    mutationFn: saveTokenIfValid,
    onSuccess: (): void => {
      // 앞선 토큰으로 읽은 내용과 오류를 버린다
      queryClient.clear();
      void navigate(HOME_PATH);
    },
  });

  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    saveMutation.mutate(token.trim());
  }

  function remove(): void {
    removeToken();
    queryClient.clear();
    setHasToken(false);
    setIsRemoving(false);
  }

  return (
    <section>
      <PageHeader title="토큰" description="GitHub 에서 읽고 쓸 때 쓰는 토큰이에요. 토큰은 이 브라우저에만 저장돼요.">
        {hasToken
          ? <button type="button" data-variant="danger" onClick={(): void => setIsRemoving(true)}>토큰 지우기</button>
          : null}
      </PageHeader>
      {hasToken
        ? <p>이 브라우저에 토큰이 저장되어 있어요. 새 토큰을 넣으면 바뀌어요.</p>
        : <p>GitHub 에서 읽으려면 토큰을 넣어 주세요.</p>}
      <form className={styles.form} onSubmit={save}>
        <ol className={styles.hint}>
          <li>
            <a className="button" href={githubTokenUrl()} target="_blank" rel="noreferrer">GitHub 에서 토큰 만들기</a>
            {" "}권한(Actions, Contents, Issues, Pull requests 쓰기, Secrets 읽기)이 미리 채워진 화면이 열려요.
          </li>
          <li>Repository access 에서 Only select repositories 를 고르고 {REPOSITORY} 를 넣어요. 공유 스킬 저장소를 쓰면 그것도 넣어요.</li>
          <li>Generate token 을 누르고, 복사한 토큰을 아래에 붙여 넣으면 바로 확인하고 저장해요.</li>
        </ol>
        <label className={styles.field}>
          <span>토큰 <small>스킬 저장소를 대시보드에서 새로 만들 때만 Administration 쓰기를 더 주세요.</small></span>
          <input
            type="password" required autoComplete="off" value={token} placeholder="github_pat_..."
            aria-invalid={token.trim() !== "" && !looksLikeGithubToken(token)}
            onChange={(event): void => setToken(event.target.value)}
            onPaste={(event): void => {
              const pasted: string = event.clipboardData.getData("text");
              if (looksLikeGithubToken(pasted)) {
                event.preventDefault();
                setToken(pasted.trim());
                saveMutation.mutate(pasted.trim());
              }
            }}
          />
        </label>
        {token.trim() !== "" && !looksLikeGithubToken(token)
          ? <p className={styles.hint} role="alert">GitHub 토큰은 github_pat_ 이나 ghp_ 로 시작해요.</p>
          : null}
        <div className={styles.actions}>
          <button type="submit" data-variant="primary" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? "확인하는 중…" : "저장"}
          </button>
        </div>
      </form>
      {saveMutation.isError ? <QueryErrorNotice error={saveMutation.error} /> : null}
      {isRemoving ? (
        <ConfirmDialog
          title="토큰을 지울까요?"
          confirmLabel="토큰 지우기"
          isPending={false}
          onClose={(): void => setIsRemoving(false)}
          onConfirm={remove}
        >
          <p>지우면 이 브라우저에서 대시보드를 볼 수 없어요. 다시 넣으면 볼 수 있어요.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}
