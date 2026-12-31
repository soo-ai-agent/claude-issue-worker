import { useMutation, useQueryClient, type QueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { type ClipboardEvent, type FormEvent, useState, type ChangeEvent, type JSX } from "react";
import { Link, Navigate } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import noticeStyles from "@/components/query/query-notice.module.css";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import styles from "@/components/ui/form.module.css";
import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY } from "@/config/dashboard";
import { HOME_PATH } from "@/config/paths";
import { clearStoredDrafts } from "@/features/editor/hooks/use-drafts";
import { getGithubTokenUrl, hasGithubTokenShape } from "@/features/token/utils/key-links";
import { saveTokenIfValid } from "@/lib/auth";
import { canTokenHelp, isNoAccess } from "@/lib/error-message";
import { type InstallCheck } from "@/lib/github/setup";
import { loadToken, removeToken } from "@/lib/token";
import { StatusTone } from "@/types/status-tone";
import { PageContainer } from "@/components/layouts/page-container";
import baseStyles from "@/components/ui/base.module.css";
import { useGetInstallCheck } from "@/hooks/use-get-install-check";

export function TokenRoute(): JSX.Element {
  return (
    <PageContainer>
      <TokenContent />
    </PageContainer>
  );
}

function TokenContent(): JSX.Element {
  const queryClient: QueryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean>((): boolean => loadToken() !== "");
  const [isJustSaved, setIsJustSaved] = useState<boolean>(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState<boolean>(false);

  function clearSavedData(): void {
    removeToken();
    // clear 는 떠 있는 화면에 알리지 않아 옛 자료가 남으므로 먼저 reset 한다
    for (const query of queryClient.getQueryCache().getAll()) {
      query.reset();
    }
    queryClient.clear();
    // 함께 쓰는 컴퓨터에 비공개 저장소의 코드가 남지 않게 한다
    clearStoredDrafts();
    setHasToken(false);
    setIsJustSaved(false);
    setIsConfirmOpen(false);
  }

  function showSavedToken(): void {
    setHasToken(true);
    setIsJustSaved(true);
  }

  return (
    <section>
      <PageHeader title="토큰" description="대시보드가 GitHub 저장소를 읽고 쓸 때 쓰는 열쇠예요.">
        {hasToken ? (
          <Button data-variant="danger" onClick={(): void => setIsConfirmOpen(true)}>
            토큰 지우기
          </Button>
        ) : (
          <></>
        )}
      </PageHeader>
      <div className={styles.state}>
        <span className={styles.stateLabel}>지금 상태</span>
        {hasToken ? (
          <>
            <StatusBadge tone={StatusTone.OK} label="이 브라우저에 저장됨" />
            <PermissionBadge />
          </>
        ) : (
          <StatusBadge tone={StatusTone.WAITING} label="토큰 없음" />
        )}
      </div>
      <TokenForm hasToken={hasToken} onSaved={showSavedToken} />
      {isJustSaved ? <SavedTokenCheck /> : <></>}
      {isConfirmOpen ? (
        <ConfirmDialog title="토큰을 지울까요?" confirmLabel="토큰 지우기" isPending={false} onClose={(): void => setIsConfirmOpen(false)} onConfirm={clearSavedData}>
          <p>지우면 이 브라우저에서 대시보드를 볼 수 없어요. 토큰을 다시 넣으면 다시 볼 수 있어요.</p>
          <p>「파일」 메뉴에서 고치고 아직 커밋으로 올리지 않은 내용과 그 밖의 화면에서 쓰던 글이 있으면 함께 지워져요.</p>
        </ConfirmDialog>
      ) : (
        <></>
      )}
    </section>
  );
}

function PermissionBadge(): JSX.Element {
  const installQuery: UseQueryResult<InstallCheck, Error> = useGetInstallCheck();

  if (installQuery.isPending) {
    return <StatusBadge tone={StatusTone.IDLE} label="권한 확인 중" />;
  }
  if (installQuery.isError) {
    if (!canTokenHelp(installQuery.error)) {
      return <StatusBadge tone={StatusTone.WAITING} label="권한을 확인하지 못했어요" />;
    }
    return <StatusBadge tone={StatusTone.FAILED} label="이 토큰으로 저장소를 읽지 못했어요 · 아래에서 새 토큰을 넣어요" />;
  }
  const canReadSecrets: boolean = installQuery.data.hasSecret !== null;
  if (!canReadSecrets) {
    return <StatusBadge tone={StatusTone.WAITING} label="Secrets 읽기 권한 없음 · 아래 1번으로 새 토큰을 만들어요" />;
  }
  return <StatusBadge tone={StatusTone.OK} label="Secrets 읽기 권한 있음" />;
}

// 저장할 때는 저장소가 읽히는지만 봐서, Secrets 권한이 없는 토큰도 저장된다
function SavedTokenCheck(): JSX.Element {
  const installQuery: UseQueryResult<InstallCheck, Error> = useGetInstallCheck();

  if (installQuery.isPending) {
    return <QueryLoading label="토큰을 저장했어요. 권한을 확인하는 중이에요…" />;
  }
  if (installQuery.isError) {
    const checkText: string = canTokenHelp(installQuery.error) ? "저장한 토큰에 권한이 모자라요. 위 1번으로 새 토큰을 만들어 주세요." : "토큰은 저장했지만 권한을 확인하지 못했어요.";
    return (
      <>
        <QueryErrorNotice error={installQuery.error} />
        <p className={noticeStyles.warning} role="status">
          {checkText} <Link to={HOME_PATH}>그래도 홈으로 가기</Link>
        </p>
      </>
    );
  }
  const canReadSecrets: boolean = installQuery.data.hasSecret !== null;
  if (canReadSecrets) {
    return <Navigate to={HOME_PATH} />;
  }
  return (
    <p className={noticeStyles.warning} role="status">
      지금 저장된 토큰은 Secrets 읽기 권한이 없어요. 위 2번에서 이 저장소를 골랐는지 확인해 주세요. 고르지 않은 토큰으로는 이슈를 맡기지 못해요. <Link to={HOME_PATH}>그래도 홈으로 가기</Link>
    </p>
  );
}

interface TokenFormProps {
  hasToken: boolean;
  onSaved: () => void;
}

function TokenForm({ hasToken, onSaved }: TokenFormProps): JSX.Element {
  const queryClient: QueryClient = useQueryClient();
  const [token, setToken] = useState<string>("");
  const isWrongShape: boolean = token.trim() !== "" && !hasGithubTokenShape(token);

  const save: UseMutationResult<void, Error, string> = useMutation({
    mutationFn: saveTokenIfValid,
    onSuccess: (): void => {
      void queryClient.resetQueries();
      // 권한이 모자라면 이 화면에 머무르므로 저장한 토큰을 입력 칸에서 지운다
      setToken("");
      onSaved();
    },
  });

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    save.mutate(token.trim());
  }

  function savePasted(event: ClipboardEvent<HTMLInputElement>): void {
    const pasted: string = event.clipboardData.getData("text");
    if (hasGithubTokenShape(pasted)) {
      event.preventDefault();
      setToken(pasted.trim());
      save.mutate(pasted.trim());
    }
  }

  return (
    <>
      <form className={styles.form} onSubmit={submit} aria-labelledby="token-form-title">
        <h3 id="token-form-title" className={styles.formTitle}>
          {hasToken ? "새 토큰으로 바꾸기" : "토큰 넣기"}
        </h3>
        <TokenSteps />
        <label className={styles.field}>
          <span>토큰</span>
          <input
            type="password"
            required
            autoComplete="off"
            value={token}
            placeholder="github_pat_..."
            aria-describedby="token-help"
            aria-invalid={isWrongShape}
            onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setToken(event.target.value)}
            onPaste={savePasted}
          />
          <small id="token-help">토큰은 이 브라우저에만 저장되고 다른 곳으로 보내지 않아요.</small>
        </label>
        <details open={hasToken}>
          <summary>토큰에 담는 권한</summary>
          <span className={styles.permissions}>Actions · Contents · Issues · Pull requests 쓰기, Secrets 읽기</span>
          <span className={styles.permissions}>대시보드에서 공유 스킬 저장소를 새로 만들 때만 Administration 쓰기를 더 주세요.</span>
        </details>
        {isWrongShape ? (
          <p className={styles.problem} role="alert">
            GitHub 토큰은 github_pat_ 이나 ghp_ 로 시작해요. 복사한 값을 다시 확인해 주세요.
          </p>
        ) : (
          <></>
        )}
        <div className={styles.actions}>
          <Button type="submit" data-variant="primary" disabled={save.isPending}>
            {save.isPending ? "확인하는 중…" : "확인하고 저장"}
          </Button>
        </div>
      </form>
      {save.isError ? <QueryErrorNotice error={save.error} /> : <></>}
      {isNoAccess(save.error) ? (
        <p className={noticeStyles.warning} role="status">
          이 토큰은 저장하지 않았어요. 위 2번에서 이 저장소를 골랐는지 확인해 주세요.
        </p>
      ) : (
        <></>
      )}
    </>
  );
}

function TokenSteps(): JSX.Element {
  return (
    <ol className={styles.steps}>
      <li>
        <span className={styles.stepText}>필요한 권한이 미리 채워진 GitHub 화면을 열어요.</span>
        <a className={baseStyles.button} data-button="" href={getGithubTokenUrl()} target="_blank" rel="noreferrer">
          GitHub 에서 토큰 만들기<span className={baseStyles.srOnly}> (새 탭)</span>
        </a>
      </li>
      <li>
        <span className={styles.stepText}>
          <strong>Repository access</strong> 에서 <strong>Only select repositories</strong> 를 고르고 <code className={baseStyles.data}>{REPOSITORY}</code> 를 넣어요. 공유 스킬 저장소를 쓰면 그것도
          함께 넣어요.
        </span>
      </li>
      <li>
        <span className={styles.stepText}>
          <strong>Generate token</strong> 을 누르고, 복사한 토큰을 아래 칸에 붙여 넣으면 바로 저장해요.
        </span>
      </li>
    </ol>
  );
}
