import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { useNavigate } from "react-router-dom";

import { saveTokenIfValid } from "@/api/token";
import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { HOME_PATH } from "@/config/dashboard";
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
      <p>
        이 저장소에 Actions 쓰기, Issues 쓰기, Pull requests 읽기, Contents 쓰기 권한을 준 fine-grained 토큰이에요.
        Contents 쓰기는 PR 병합과 설정 저장에 필요해요.
        공유 스킬 저장소를 쓰면 그 저장소도 넣고 Contents 쓰기, Pull requests 쓰기를 줘요. 스킬 저장소를 대시보드에서
        만들려면 Administration 쓰기도 필요해요.
        설치 점검에서 Secret 을 확인하려면 Secrets 읽기도 주세요 (선택).
        토큰은 이 브라우저에만 저장해요.
      </p>
      <form className={styles.form} onSubmit={save}>
        <label className={styles.field}>
          토큰
          <input
            type="password" required autoComplete="off" value={token}
            onChange={(event): void => setToken(event.target.value)}
          />
        </label>
        <button type="submit" data-variant="primary" disabled={saveMutation.isPending}>저장</button>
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
