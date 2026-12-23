import { type UseMutationResult, type UseQueryResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { useNavigate } from "react-router-dom";

import type { InstallCheck } from "@/api/setup";
import { saveTokenIfValid } from "@/api/token";
import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { HOME_PATH, REPOSITORY } from "@/config/dashboard";
import { githubTokenUrl, looksLikeGithubToken } from "@/features/dashboard/utils/key-links";
import { clearStoredDrafts } from "@/features/editor/hooks/use-drafts";
import { useGetInstallCheck } from "@/features/settings/hooks/use-get-install-check";
import { loadToken, removeToken } from "@/lib/token";
import { StatusTone } from "@/types/status-tone";
import styles from "@styles/app/routes/form.module.css";

// 시스템 화면의 「Claude 로그인 키」 줄과 같은 판단으로, 저장한 토큰에 빠진 권한이 있는지 알려 준다
function PermissionBadge(): JSX.Element | null {
  const installQuery: UseQueryResult<InstallCheck, Error> = useGetInstallCheck();
  if (installQuery.isPending) {
    return <StatusBadge tone={StatusTone.IDLE} label="권한 확인 중" />;
  }
  if (installQuery.isError) {
    return <StatusBadge tone={StatusTone.FAILED} label="이 토큰으로 저장소를 읽지 못했어요 · 아래에서 새 토큰을 넣어요" />;
  }
  return installQuery.data.hasSecret === null
    ? <StatusBadge tone={StatusTone.WAITING} label="Secrets 읽기 권한 없음 · 아래 1번으로 새 토큰을 만들어요" />
    : <StatusBadge tone={StatusTone.OK} label="Secrets 읽기 권한 있음" />;
}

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
    // 고치다 만 코드도 함께 지운다. 비공개 저장소의 코드가 함께 쓰는 컴퓨터에 남지 않게
    clearStoredDrafts();
    queryClient.clear();
    setHasToken(false);
    setIsRemoving(false);
  }

  return (
    <section>
      <PageHeader title="토큰" description="대시보드가 GitHub 저장소를 읽고 쓸 때 쓰는 열쇠예요.">
        {hasToken
          ? <button type="button" data-variant="danger" onClick={(): void => setIsRemoving(true)}>토큰 지우기</button>
          : null}
      </PageHeader>
      <div className={styles.state}>
        <span className={styles.stateLabel}>지금 상태</span>
        {hasToken
          ? <><StatusBadge tone={StatusTone.OK} label="이 브라우저에 저장됨" /><PermissionBadge /></>
          : <StatusBadge tone={StatusTone.WAITING} label="토큰 없음" />}
        <span className={styles.hint}>
          {hasToken ? "새 토큰을 넣으면 지금 토큰을 바꿔요." : "대시보드가 GitHub 을 읽으려면 토큰이 있어야 해요."}
        </span>
      </div>
      <form className={styles.form} onSubmit={save} aria-labelledby="token-form-title">
        <h3 id="token-form-title" className={styles.formTitle}>{hasToken ? "새 토큰으로 바꾸기" : "토큰 넣기"}</h3>
        <ol className={styles.steps}>
          <li>
            <span className={styles.stepText}>
              아래 버튼을 누르면 필요한 권한이 미리 채워진 GitHub 화면이 새 창으로 열려요.
              <span className={styles.permissions}>Actions · Contents · Issues · Pull requests 쓰기, Secrets 읽기</span>
            </span>
            <a className="button" href={githubTokenUrl()} target="_blank" rel="noreferrer">
              GitHub 에서 토큰 만들기<span className="sr-only"> (새 창)</span>
            </a>
          </li>
          <li>
            <span className={styles.stepText}>
              <strong>Repository access</strong> 에서 <strong>Only select repositories</strong> 를 고르고{" "}
              <code className="data">{REPOSITORY}</code> 를 넣어요. 공유 스킬 저장소를 쓰면 그것도 함께 넣어요.
            </span>
          </li>
          <li>
            <span className={styles.stepText}>
              <strong>Generate token</strong> 을 누르고 복사한 토큰을 아래 칸에 붙여 넣어요. 붙여 넣으면 바로 확인하고 저장해요.
            </span>
          </li>
        </ol>
        <label className={styles.field}>
          <span>토큰</span>
          <input
            type="password" required autoComplete="off" value={token} placeholder="github_pat_..."
            aria-describedby="token-help"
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
          <small id="token-help">
            토큰은 이 브라우저에만 저장되고 다른 곳으로 보내지 않아요. 대시보드에서 공유 스킬 저장소를 새로 만들 때만 Administration 쓰기 권한을 더 주세요.
          </small>
        </label>
        {token.trim() !== "" && !looksLikeGithubToken(token)
          ? <p className={styles.problem} role="alert">GitHub 토큰은 github_pat_ 이나 ghp_ 로 시작해요. 복사한 값을 다시 확인해 주세요.</p>
          : null}
        <div className={styles.actions}>
          <button type="submit" data-variant="primary" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? "확인하는 중…" : "확인하고 저장"}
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
          <p>지우면 이 브라우저에서 대시보드를 볼 수 없어요. 토큰을 다시 넣으면 다시 볼 수 있어요.</p>
          <p>「파일」 메뉴에서 고치고 아직 커밋으로 올리지 않은 내용이 있으면 함께 지워져요.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}
