import { type FormEvent, type JSX, type RefObject, useEffect, useId, useRef } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { MarkdownEditor } from "@/components/ui/markdown";
import { type CommentFormView, useCommentForm } from "@/features/dashboard/hooks/use-comment-form";
import type { Issue } from "@/types/github/issue";
import { hasClaudeLabel } from "@/utils/claude-label";
import styles from "./comment-form.module.css";

/**
 * 이슈에 코멘트를 남기는 칸입니다. 엔진의 질문에 답하거나 계획을 고쳐 달라고 할 때 씁니다.
 *
 * 엔진은 claude 라벨이 붙은 열린 이슈의 코멘트만 읽으므로, 그 밖의 이슈에는 칸 대신 안내를 보여 줍니다.
 */
export function CommentForm({ issue }: { readonly issue: Issue }): JSX.Element {
  const view: CommentFormView = useCommentForm(issue.number);
  const fieldId: string = useId();
  const formRef: RefObject<HTMLFormElement | null> = useRef<HTMLFormElement>(null);

  // 코멘트를 적는 답(부탁 카드)으로 왔으면 이 칸까지 내려간다. 스크롤 위치는 React 가 그리지 않는 값이라 ref 로 맞춘다
  useEffect((): void => {
    if (view.askedVisit !== null) {
      formRef.current?.scrollIntoView({ block: "center" });
    }
  }, [view.askedVisit]);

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
