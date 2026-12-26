import { type ChangeEvent, type ClipboardEvent, type FormEvent, type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { TokenSteps } from "@/features/token/components/token-steps";
import { type SaveToken, useSaveToken } from "@/features/token/hooks/use-save-token";
import { hasGithubTokenShape } from "@/features/token/utils/key-links";
import styles from "@/components/ui/form.module.css";

export function TokenForm({ hasToken }: { hasToken: boolean }): JSX.Element {
  const [token, setToken] = useState<string>("");
  const saving: SaveToken = useSaveToken();
  const isWrongShape: boolean = token.trim() !== "" && !hasGithubTokenShape(token);

  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    saving.save(token.trim());
  }

  function savePasted(event: ClipboardEvent<HTMLInputElement>): void {
    const pasted: string = event.clipboardData.getData("text");
    if (hasGithubTokenShape(pasted)) {
      event.preventDefault();
      setToken(pasted.trim());
      saving.save(pasted.trim());
    }
  }

  return (
    <>
      <form className={styles.form} onSubmit={save} aria-labelledby="token-form-title">
        <h3 id="token-form-title" className={styles.formTitle}>{hasToken ? "새 토큰으로 바꾸기" : "토큰 넣기"}</h3>
        <TokenSteps />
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
    </>
  );
}
