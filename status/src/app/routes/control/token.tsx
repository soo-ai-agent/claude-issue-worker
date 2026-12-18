import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { useNavigate } from "react-router-dom";

import { saveTokenIfValid } from "@/api/token";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { HOME_PATH } from "@/config/dashboard";
import { loadToken, removeToken } from "@/lib/token";
import styles from "@styles/app/routes/control/form.module.css";

export function TokenRoute(): JSX.Element {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  const navigate: ReturnType<typeof useNavigate> = useNavigate();
  const [token, setToken] = useState<string>("");
  const [hasToken, setHasToken] = useState<boolean>(() => loadToken() !== "");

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
  }

  return (
    <section>
      <h2>토큰</h2>
      {hasToken ? <p>이 브라우저에 토큰이 저장되어 있어요.</p> : <p>GitHub 에서 읽으려면 토큰을 넣어 주세요.</p>}
      <p>
        이 저장소에 Actions 쓰기, Issues 쓰기, Pull requests 읽기, Contents 읽기 권한을 준 fine-grained 토큰이에요.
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
        <button type="submit" disabled={saveMutation.isPending}>저장</button>
      </form>
      {saveMutation.isError ? <QueryErrorNotice error={saveMutation.error} /> : null}
      {hasToken ? <button type="button" onClick={remove}>토큰 지우기</button> : null}
    </section>
  );
}
