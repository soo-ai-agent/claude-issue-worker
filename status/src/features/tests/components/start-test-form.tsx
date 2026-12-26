import type { ChangeEvent, FormEvent, JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { type StartTestFormView, useStartTestForm } from "@/features/tests/hooks/use-start-test-form";
import styles from "./tests.module.css";

export function StartTestForm(): JSX.Element {
  const form: StartTestFormView = useStartTestForm();

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    form.submit();
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    form.changePr(event.target.value);
  }

  return (
    <form className={styles.startForm} onSubmit={handleSubmit}>
      <label>
        PR 번호
        <input type="number" min={1} required placeholder="예: 12" inputMode="numeric" value={form.pr} onChange={handleChange} />
      </label>
      <Button type="submit" data-variant="primary" disabled={form.isStarting}>{form.isStarting ? "띄우는 중" : "테스트 돌리기"}</Button>
      {form.isStarted ? <p role="status">띄웠어요. 몇 초 뒤 실행 기록에 나와요.</p> : <></>}
      {form.error !== null ? <QueryErrorNotice error={form.error} /> : <></>}
    </form>
  );
}
