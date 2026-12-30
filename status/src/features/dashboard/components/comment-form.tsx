// 이슈에 코멘트를 남기는 칸
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { MarkdownEditor } from "@/components/ui/markdown";
import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import type { Issue } from "@/types/github";
import { hasClaudeLabel } from "@/utils/claude-label";
import styles from "./comment-form.module.css";

interface CommentFormProps {
  issue: Issue;
  // 완료 기준을 묻는 질문에 답할 차례일 때만 준다. 답에 채울 틀이다
  answerTemplate?: string;
}

export function CommentForm({ issue, answerTemplate }: CommentFormProps) {
  // 사람이 친 글만 기억한다. 치기 전(null)에는 틀을 보여 주므로,
  // 질문이 칸보다 늦게 와도 틀이 들어가고 쓰던 글은 덮지 않는다
  const [typed, setTyped] = useState<string | null>(null);
  const body = typed ?? answerTemplate ?? "";
  const creation = useCreateComment(issue.number);
  const fieldId = useId();
  const formRef = useRef<HTMLFormElement>(null);

  // 「코멘트 남기기」 링크로 왔으면 이 칸이 보이게 화면을 내린다. 같은 링크를 또 눌러도 key 가 바뀌어 다시 내려간다
  const location = useLocation();
  const scrollRequestKey = location.state?.toComment === true ? location.key : undefined;
  useEffect(() => {
    if (scrollRequestKey !== undefined) {
      formRef.current?.scrollIntoView({ block: "center" });
    }
  }, [scrollRequestKey]);

  // 질문에 답할 때 완료 기준이 없으면 Claude 가 같은 질문을 다시 한다
  const needsChecklist = answerTemplate !== undefined && readChecklist(body).length === 0;
  const hasNothingWritten = body.trim() === "" || body.trim() === answerTemplate?.trim();

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    creation.mutate(body.trim(), { onSuccess: () => setTyped("") });
  }

  if (issue.state !== "open") {
    return (
      <p className={styles.notice}>
        닫힌 이슈라 여기서는 코멘트를 받지 않아요. 더 할 일이 있으면 새 이슈로 맡겨 주세요.
      </p>
    );
  }
  if (!hasClaudeLabel(issue)) {
    return (
      <p className={styles.notice}>
        claude 라벨이 없는 이슈라 코멘트를 남겨도 Claude 가 읽지 않아요.
      </p>
    );
  }
  return (
    <form ref={formRef} className={styles.form} onSubmit={send}>
      <div className={styles.field}>
        <label htmlFor={fieldId}>코멘트</label>
        <span id={`${fieldId}-hint`} className={styles.hint}>
          {needsChecklist
            ? "'## 완료 기준' 아래 '- 항목' 이 1개 이상 있어야 Claude 가 일을 시작해요."
            : "코멘트를 남기면 Claude 가 읽고 이어서 일해요."}
        </span>
        <MarkdownEditor
          id={fieldId}
          label="코멘트"
          describedBy={`${fieldId}-hint`}
          required
          height={180}
          value={body}
          placeholder={answerTemplate ?? "예: 2번 할 일은 빼 주세요"}
          onChange={setTyped}
        />
      </div>
      <Button
        type="submit"
        data-variant="primary"
        disabled={creation.isPending || hasNothingWritten}
      >
        코멘트 남기기
      </Button>
      {creation.isSuccess && (
        <p className={styles.sent} role="status">
          코멘트를 남겼어요. Claude 가 읽고 이어서 일해요. 다른 이슈를 작업 중이면 그 일이 끝난 뒤에
          시작해요.
        </p>
      )}
      {creation.isError && <QueryErrorNotice error={creation.error} />}
    </form>
  );
}
