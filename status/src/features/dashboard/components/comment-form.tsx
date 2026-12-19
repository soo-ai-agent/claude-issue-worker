import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";
import type { Comment } from "@/types/github";
import styles from "@styles/features/dashboard/components/comment-form.module.css";

/** 이슈에 코멘트를 남기는 칸입니다. 엔진의 질문에 답하거나 계획을 고쳐 달라고 할 때 씁니다. */
export function CommentForm({ issueNumber }: { issueNumber: number }): JSX.Element {
  const [body, setBody] = useState<string>("");
  const create: UseMutationResult<Comment, Error, string> = useCreateComment(issueNumber);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    create.mutate(body.trim(), { onSuccess: (): void => setBody("") });
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>
        코멘트
        <textarea
          required
          rows={4}
          value={body}
          placeholder="질문에 답하거나 계획을 고쳐 달라고 적어 주세요. 코멘트를 남기면 Claude 가 읽고 이어서 일해요."
          onChange={(event): void => setBody(event.target.value)}
        />
      </label>
      <button type="submit" data-variant="primary" disabled={create.isPending || body.trim() === ""}>코멘트 남기기</button>
      {create.isError ? <QueryErrorNotice error={create.error} /> : null}
    </form>
  );
}
