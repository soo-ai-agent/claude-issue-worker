import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useId, useRef, useState } from "react";
import { type Location, useLocation } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { MarkdownEditor } from "@/components/ui/markdown";
import type { ToCommentState } from "@/features/dashboard/components/person-todo";
import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";
import type { Comment, Issue } from "@/types/github";
import { hasClaudeLabel } from "@/utils/claude-label";
import styles from "@styles/features/dashboard/components/comment-form.module.css";

/**
 * 이슈에 코멘트를 남기는 칸입니다. 엔진의 질문에 답하거나 계획을 고쳐 달라고 할 때 씁니다.
 *
 * 엔진은 claude 라벨이 붙은 열린 이슈의 코멘트만 읽으므로, 그 밖의 이슈에는 칸 대신 안내를 보여 줍니다.
 */
export function CommentForm({ issue }: { issue: Issue }): JSX.Element {
  const [body, setBody] = useState<string>("");
  const create: UseMutationResult<Comment, Error, string> = useCreateComment(issue.number);
  const fieldId: string = useId();
  // 「코멘트 남기기」 버튼으로 왔으면 이 칸까지 내려간다. 같은 버튼을 다시 눌러도 내려가게 이동마다 한 번씩 한다
  const location: Location<ToCommentState | null> = useLocation();
  const scrolledKey = useRef<string | null>(null);
  const scrollIfAsked = (form: HTMLFormElement | null): void => {
    if (form !== null && location.state?.toComment === true && scrolledKey.current !== location.key) {
      scrolledKey.current = location.key;
      form.scrollIntoView({ block: "center" });
    }
  };

  if (issue.state !== "open") {
    return <p className={styles.notice}>닫힌 이슈라 여기서는 코멘트를 받지 않아요. 더 할 일이 있으면 새 이슈로 맡겨 주세요.</p>;
  }
  if (!hasClaudeLabel(issue)) {
    return <p className={styles.notice}>claude 라벨이 없는 이슈라 코멘트를 남겨도 Claude 가 읽지 않아요.</p>;
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    create.mutate(body.trim(), { onSuccess: (): void => setBody("") });
  }

  return (
    <form ref={scrollIfAsked} className={styles.form} onSubmit={submit}>
      <div className={styles.field}>
        <label htmlFor={fieldId}>코멘트</label>
        <span id={`${fieldId}-hint`} className={styles.hint}>
          코멘트를 남기면 Claude 가 읽고 이어서 일해요.
        </span>
        <MarkdownEditor
          id={fieldId}
          label="코멘트"
          describedBy={`${fieldId}-hint`}
          required
          height={180}
          value={body}
          placeholder="예: 2번 할 일은 빼 주세요"
          onChange={setBody}
        />
      </div>
      <button type="submit" data-variant="primary" disabled={create.isPending || body.trim() === ""}>코멘트 남기기</button>
      {create.isError ? <QueryErrorNotice error={create.error} /> : null}
    </form>
  );
}
