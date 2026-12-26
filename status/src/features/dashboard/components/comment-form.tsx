import { type FormEvent, type JSX, type RefObject, useEffect, useId, useRef } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { MarkdownEditor } from "@/components/ui/markdown";
import { type CommentFormView, useCommentForm } from "@/features/dashboard/hooks/use-comment-form";
import type { Issue } from "@/types/github/issue";
import { hasClaudeLabel } from "@/utils/claude-label";
import styles from "./comment-form.module.css";

export function CommentForm({ issue }: { readonly issue: Issue }): JSX.Element {
  const view: CommentFormView = useCommentForm(issue.number);
  const fieldId: string = useId();
  const formRef: RefObject<HTMLFormElement | null> = useRef<HTMLFormElement>(null);

  useEffect((): void => {
    if (view.scrollRequestKey !== null) {
      formRef.current?.scrollIntoView({ block: "center" });
    }
  }, [view.scrollRequestKey]);

  if (issue.state !== "open") {
    return <p className={styles.notice}>닫힌 이슈라 여기서는 코멘트를 받지 않아요. 더 할 일이 있으면 새 이슈로 맡겨 주세요.</p>;
  }
  if (!hasClaudeLabel(issue)) {
    return <p className={styles.notice}>claude 라벨이 없는 이슈라 코멘트를 남겨도 Claude 가 읽지 않아요.</p>;
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    view.submit();
  }

  return (
    <form ref={formRef} className={styles.form} onSubmit={submit}>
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
          value={view.body}
          placeholder="예: 2번 할 일은 빼 주세요"
          onChange={view.changeBody}
        />
      </div>
      <Button type="submit" data-variant="primary" disabled={!view.canSubmit}>코멘트 남기기</Button>
      {view.error === null ? null : <QueryErrorNotice error={view.error} />}
    </form>
  );
}
