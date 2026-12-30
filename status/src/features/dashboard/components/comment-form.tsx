// 이슈에 코멘트를 남기는 칸
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { MarkdownEditor } from "@/components/ui/markdown";
import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";
import type { Issue } from "@/types/github";
import { hasClaudeLabel } from "@/utils/claude-label";
import styles from "./comment-form.module.css";

export function CommentForm({ issue }: { issue: Issue }) {
  const [body, setBody] = useState("");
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

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    creation.mutate(body.trim(), { onSuccess: () => setBody("") });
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
      <Button
        type="submit"
        data-variant="primary"
        disabled={creation.isPending || body.trim() === ""}
      >
        코멘트 남기기
      </Button>
      {creation.isSuccess && (
        <p role="status">
          코멘트를 남겼어요. Claude 가 읽고 이어서 일해요. 다른 이슈를 작업 중이면 그 일이 끝난 뒤에
          시작해요.
        </p>
      )}
      {creation.isError && <QueryErrorNotice error={creation.error} />}
    </form>
  );
}
