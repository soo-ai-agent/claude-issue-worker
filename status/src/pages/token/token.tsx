// 「토큰」 화면. 대시보드가 GitHub 저장소를 읽고 쓸 때 쓰는 토큰을 넣고, 바꾸고, 지운다
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ClipboardEvent, type FormEvent, useState } from "react";
import { Link, Navigate } from "react-router-dom";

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
import { installCheckOptions } from "@/lib/github/setup";
import { loadToken, removeToken } from "@/lib/token";
import { StatusTone } from "@/types/shared";

export function TokenRoute() {
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState(() => loadToken() !== "");
  // 이 화면에서 방금 새 토큰을 저장했나
  const [isJustSaved, setIsJustSaved] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  function remove() {
    removeToken();
    // clear 는 떠 있는 화면에 알리지 않아, 메뉴의 할 일 수와 탭 제목의 수가 다음 읽기까지 남는다.
    // 지우기 전에 조회마다 비웠다고 알린다
    for (const query of queryClient.getQueryCache().getAll()) {
      query.reset();
    }
    queryClient.clear();
    // 비공개 저장소의 코드가 함께 쓰는 컴퓨터에 남지 않게,
    // 고치다 만 코드와 쓰던 글(새 이슈, 「대화로 작업」의 요청, 이슈 「고치기」)도 지운다
    clearStoredDrafts();
    setHasToken(false);
    setIsJustSaved(false);
    setIsConfirmOpen(false);
  }

  function showSavedToken() {
    setHasToken(true);
    setIsJustSaved(true);
  }

  return (
    <section>
      <PageHeader title="토큰" description="대시보드가 GitHub 저장소를 읽고 쓸 때 쓰는 열쇠예요.">
        {hasToken && (
          <Button data-variant="danger" onClick={() => setIsConfirmOpen(true)}>
            토큰 지우기
          </Button>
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
      {isJustSaved && <SavedTokenCheck />}
      {isConfirmOpen && (
        <ConfirmDialog
          title="토큰을 지울까요?"
          confirmLabel="토큰 지우기"
          isPending={false}
          onClose={() => setIsConfirmOpen(false)}
          onConfirm={remove}
        >
          <p>
            지우면 이 브라우저에서 대시보드를 볼 수 없어요. 토큰을 다시 넣으면 다시 볼 수 있어요.
          </p>
          <p>
            「파일」 메뉴에서 고치고 아직 커밋으로 올리지 않은 내용과 그 밖의 화면에서 쓰던 글이
            있으면 함께 지워져요.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}

// 저장된 토큰으로 Secrets 를 읽을 수 있는지 알려 준다
function PermissionBadge() {
  const installQuery = useQuery(installCheckOptions());

  if (installQuery.isPending) {
    return <StatusBadge tone={StatusTone.IDLE} label="권한 확인 중" />;
  }
  if (installQuery.isError) {
    // 네트워크나 요청 한도 탓이면 토큰은 멀쩡하므로 새 토큰을 넣으라고 하지 않는다
    if (!canTokenHelp(installQuery.error)) {
      return <StatusBadge tone={StatusTone.WAITING} label="권한을 확인하지 못했어요" />;
    }
    return (
      <StatusBadge
        tone={StatusTone.FAILED}
        label="이 토큰으로 저장소를 읽지 못했어요 · 아래에서 새 토큰을 넣어요"
      />
    );
  }
  // 토큰에 Secrets 권한이 없으면 GitHub 이 Secret 이 있는지 알려 주지 않아 null 이 온다
  if (installQuery.data.hasSecret === null) {
    return (
      <StatusBadge
        tone={StatusTone.WAITING}
        label="Secrets 읽기 권한 없음 · 아래 1번으로 새 토큰을 만들어요"
      />
    );
  }
  return <StatusBadge tone={StatusTone.OK} label="Secrets 읽기 권한 있음" />;
}

// 방금 저장한 토큰으로 Secrets 를 읽을 수 있으면 홈으로 보내고, 읽지 못하면 이 화면에 머물러 알린다.
// 저장할 때는 저장소가 읽히는지만 봐서, 저장소를 고르지 않아 읽기만 되는 토큰도 저장되기 때문이다
function SavedTokenCheck() {
  const installQuery = useQuery(installCheckOptions());

  if (installQuery.isPending) {
    return <QueryLoading label="토큰을 저장했어요. 권한을 확인하는 중이에요…" />;
  }
  // 확인하지 못한 까닭(네트워크, 요청 한도)을 그대로 알린다. 저장소를 고르지 않은 탓으로 돌리지 않는다
  if (installQuery.isError) {
    // 권한이 없다고 확인된 실패(401, 403)를 「확인하지 못했어요」라고 적으면 위의 알림과 어긋난다
    const checkText = canTokenHelp(installQuery.error)
      ? "저장한 토큰에 권한이 모자라요. 위 1번으로 새 토큰을 만들어 주세요."
      : "토큰은 저장했지만 권한을 확인하지 못했어요.";
    return (
      <>
        <QueryErrorNotice error={installQuery.error} />
        <p className={noticeStyles.warning} role="status">
          {checkText} <Link to={HOME_PATH}>그래도 홈으로 가기</Link>
        </p>
      </>
    );
  }
  if (installQuery.data.hasSecret !== null) {
    return <Navigate to={HOME_PATH} />;
  }
  // 새 토큰을 넣다 실패해도 이 알림은 남는다. 실패한 토큰이 아니라 저장된 토큰 이야기임을 적는다
  return (
    <p className={noticeStyles.warning} role="status">
      지금 저장된 토큰은 Secrets 읽기 권한이 없어요. 위 2번에서 이 저장소를 골랐는지 확인해 주세요.
      고르지 않은 토큰으로는 이슈를 맡기지 못해요. <Link to={HOME_PATH}>그래도 홈으로 가기</Link>
    </p>
  );
}

interface TokenFormProps {
  hasToken: boolean;
  onSaved: () => void;
}

function TokenForm({ hasToken, onSaved }: TokenFormProps) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState("");
  const isWrongShape = token.trim() !== "" && !hasGithubTokenShape(token);

  const save = useMutation({
    mutationFn: saveTokenIfValid,
    onSuccess: () => {
      // 옛 토큰으로 읽어 둔 것을 비우고, 이 화면에 보이는 것은 새 토큰으로 다시 읽는다
      void queryClient.resetQueries();
      // 권한이 모자라면 이 화면에 머무르므로, 저장한 토큰을 입력 칸에 남겨 두지 않는다
      setToken("");
      onSaved();
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(token.trim());
  }

  // 토큰을 붙여 넣으면 버튼을 누르지 않아도 바로 저장한다
  function savePasted(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text");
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
            onChange={(event) => setToken(event.target.value)}
            onPaste={savePasted}
          />
          <small id="token-help">토큰은 이 브라우저에만 저장되고 다른 곳으로 보내지 않아요.</small>
        </label>
        <details open={hasToken}>
          <summary>토큰에 담는 권한</summary>
          <span className={styles.permissions}>
            Actions · Contents · Issues · Pull requests 쓰기, Secrets 읽기
          </span>
          <span className={styles.permissions}>
            대시보드에서 공유 스킬 저장소를 새로 만들 때만 Administration 쓰기를 더 주세요.
          </span>
        </details>
        {isWrongShape && (
          <p className={styles.problem} role="alert">
            GitHub 토큰은 github_pat_ 이나 ghp_ 로 시작해요. 복사한 값을 다시 확인해 주세요.
          </p>
        )}
        <div className={styles.actions}>
          <Button type="submit" data-variant="primary" disabled={save.isPending}>
            {save.isPending ? "확인하는 중…" : "확인하고 저장"}
          </Button>
        </div>
      </form>
      {save.isError && <QueryErrorNotice error={save.error} />}
      {isNoAccess(save.error) && (
        <p className={noticeStyles.warning} role="status">
          이 토큰은 저장하지 않았어요. 위 2번에서 이 저장소를 골랐는지 확인해 주세요.
        </p>
      )}
    </>
  );
}

function TokenSteps() {
  return (
    <ol className={styles.steps}>
      <li>
        <span className={styles.stepText}>필요한 권한이 미리 채워진 GitHub 화면을 열어요.</span>
        <a className="button" href={getGithubTokenUrl()} target="_blank" rel="noreferrer">
          GitHub 에서 토큰 만들기<span className="sr-only"> (새 탭)</span>
        </a>
      </li>
      <li>
        <span className={styles.stepText}>
          <strong>Repository access</strong> 에서 <strong>Only select repositories</strong> 를
          고르고 <code className="data">{REPOSITORY}</code> 를 넣어요. 공유 스킬 저장소를 쓰면
          그것도 함께 넣어요.
        </span>
      </li>
      <li>
        <span className={styles.stepText}>
          <strong>Generate token</strong> 을 누르고, 복사한 토큰을 아래 칸에 붙여 넣으면 바로
          저장해요.
        </span>
      </li>
    </ol>
  );
}
