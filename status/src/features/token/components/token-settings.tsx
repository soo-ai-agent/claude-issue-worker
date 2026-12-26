import { type ChangeEvent, type ClipboardEvent, type FormEvent, type JSX, useState } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY } from "@/config/dashboard";
import { TokenPermissionBadge } from "@/features/token/components/token-permission-badge";
import { useRemoveToken } from "@/features/token/hooks/use-remove-token";
import { type SaveToken, useSaveToken } from "@/features/token/hooks/use-save-token";
import { githubTokenUrl, looksLikeGithubToken } from "@/features/token/utils/key-links";
import { loadToken } from "@/lib/token";
import { StatusTone } from "@/types/status-tone";
import styles from "@/components/ui/form.module.css";

/**
 * 토큰을 넣고, 바꾸고, 지우는 화면 조각입니다.
 *
 * @param onTokenRemoved - 토큰을 지운 바로 뒤에 불러요. 이 브라우저에 남은 다른 기능의 내용을 함께 지울 때 씁니다.
 */
export function TokenSettings({ onTokenRemoved }: { onTokenRemoved: () => void }): JSX.Element {
  const [token, setToken] = useState<string>("");
  const [hasToken, setHasToken] = useState<boolean>((): boolean => loadToken() !== "");
  const [isRemoving, setIsRemoving] = useState<boolean>(false);
  const saving: SaveToken = useSaveToken();
  const removeStoredToken: () => void = useRemoveToken();
  const isWrongShape: boolean = token.trim() !== "" && !looksLikeGithubToken(token);

  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    saving.save(token.trim());
  }

  // 토큰처럼 생긴 글을 붙여 넣으면 버튼을 누르지 않아도 바로 저장한다
  function savePasted(event: ClipboardEvent<HTMLInputElement>): void {
    const pasted: string = event.clipboardData.getData("text");
    if (looksLikeGithubToken(pasted)) {
      event.preventDefault();
      setToken(pasted.trim());
      saving.save(pasted.trim());
    }
  }

  function remove(): void {
    removeStoredToken();
    onTokenRemoved();
    setHasToken(false);
    setIsRemoving(false);
  }

  return (
    <section>
      <PageHeader title="토큰" description="대시보드가 GitHub 저장소를 읽고 쓸 때 쓰는 열쇠예요.">
        {hasToken
          ? <Button data-variant="danger" onClick={(): void => setIsRemoving(true)}>토큰 지우기</Button>
          : null}
      </PageHeader>
      <div className={styles.state}>
        <span className={styles.stateLabel}>지금 상태</span>
        {hasToken
          ? <><StatusBadge tone={StatusTone.OK} label="이 브라우저에 저장됨" /><TokenPermissionBadge /></>
          : <StatusBadge tone={StatusTone.WAITING} label="토큰 없음" />}
      </div>
      <form className={styles.form} onSubmit={save} aria-labelledby="token-form-title">
        <h3 id="token-form-title" className={styles.formTitle}>{hasToken ? "새 토큰으로 바꾸기" : "토큰 넣기"}</h3>
        <ol className={styles.steps}>
          <li>
            <span className={styles.stepText}>
              필요한 권한이 미리 채워진 GitHub 화면을 열어요.
            </span>
            <a className="button" href={githubTokenUrl()} target="_blank" rel="noreferrer">
              GitHub 에서 토큰 만들기<span className="sr-only"> (새 탭)</span>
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
              <strong>Generate token</strong> 을 누르고, 복사한 토큰을 아래 칸에 붙여 넣으면 바로 저장해요.
            </span>
          </li>
        </ol>
        <label className={styles.field}>
          <span>토큰</span>
          <input
            type="password" required autoComplete="off" value={token} placeholder="github_pat_..."
            aria-describedby="token-help"
            aria-invalid={isWrongShape}
            onChange={(event: ChangeEvent<HTMLInputElement>): void => setToken(event.target.value)}
            onPaste={savePasted}
          />
          <small id="token-help">토큰은 이 브라우저에만 저장되고 다른 곳으로 보내지 않아요.</small>
        </label>
        <details>
          <summary>토큰에 담는 권한</summary>
          <span className={styles.permissions}>Actions · Contents · Issues · Pull requests 쓰기, Secrets 읽기</span>
          <span className={styles.permissions}>대시보드에서 공유 스킬 저장소를 새로 만들 때만 Administration 쓰기를 더 주세요.</span>
        </details>
        {isWrongShape
          ? <p className={styles.problem} role="alert">GitHub 토큰은 github_pat_ 이나 ghp_ 로 시작해요. 복사한 값을 다시 확인해 주세요.</p>
          : null}
        <div className={styles.actions}>
          <Button type="submit" data-variant="primary" disabled={saving.isSaving}>
            {saving.isSaving ? "확인하는 중…" : "확인하고 저장"}
          </Button>
        </div>
      </form>
      {saving.error === null ? null : <QueryErrorNotice error={saving.error} />}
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
