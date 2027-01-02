import type { UseMutationResult } from "@tanstack/react-query";
import { useEffect, useRef, useState, type JSX, type RefObject } from "react";
import { useLocation, type Location } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import type { PersonLink } from "@/features/dashboard/utils/person-links";
import { addUnsentText } from "@/features/dashboard/utils/unsent-text";
import { PromptComposer } from "@/features/prompt/components/prompt-composer";
import type { PromptOptions } from "@/features/prompt/types";
import { addPromptOptions } from "@/features/prompt/utils/prompt-options";
import { AgentPart } from "@/features/skills/types";
import type { Issue, Comment } from "@/types/github";
import { hasClaudeLabel } from "@/utils/claude-label";
import styles from "./comment-form.module.css";

interface CommentFormProps {
  issue: Issue;
  answerTemplate?: string;
}

export function CommentForm({ issue, answerTemplate = "" }: CommentFormProps): JSX.Element {
  const [typedText, setTypedText] = useState<string | null>(null);
  const body: string = typedText ?? answerTemplate;
  const hasTemplate: boolean = answerTemplate !== "";
  const creation: UseMutationResult<Comment, Error, string> = useCreateComment(issue.number);
  const formRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);

  // react-router 는 같은 링크를 또 눌러도 location.key 를 바꾼다
  const location: Location<Pick<PersonLink, "isCommentLink"> | null> = useLocation();
  const scrollRequestKey: string = location.state?.isCommentLink === true ? location.key : "";
  useEffect((): void => {
    if (scrollRequestKey !== "") {
      formRef.current?.scrollIntoView({ block: "center" });
    }
  }, [scrollRequestKey]);

  const isChecklistMissing: boolean = hasTemplate && readChecklist(body).length === 0;
  const isTemplateOnly: boolean = hasTemplate && body.trim() === answerTemplate.trim();

  function send(options: PromptOptions): void {
    setTypedText("");
    creation.mutate(addPromptOptions(body.trim(), options), {
      onError: (): void => setTypedText((currentText: string | null): string => addUnsentText(currentText ?? "", body)),
    });
  }

  if (issue.state !== "open") {
    return <p className={styles.notice}>닫힌 이슈라 여기서는 코멘트를 받지 않아요. 더 할 일이 있으면 새 이슈로 맡겨 주세요.</p>;
  }
  if (!hasClaudeLabel(issue)) {
    return <p className={styles.notice}>claude 라벨이 없는 이슈라 코멘트를 남겨도 Claude 가 읽지 않아요.</p>;
  }
  return (
    <div ref={formRef} className={styles.form}>
      <PromptComposer
        part={AgentPart.WORK}
        label="코멘트"
        rows={5}
        value={body}
        onChange={setTypedText}
        placeholder={hasTemplate ? answerTemplate : "예: 2번 할 일은 빼 주세요"}
        hint={isChecklistMissing ? "'## 완료 기준' 아래 '- 항목' 이 1개 이상 있어야 Claude 가 일을 시작해요." : "코멘트를 남기면 Claude 가 읽고 이어서 일해요. / 로 명령과 스킬을 불러요."}
        canSend={!creation.isPending && !isTemplateOnly}
        onSend={send}
        submitLabel={creation.isPending ? "보내는 중…" : "코멘트 남기기"}
      />
      {creation.isSuccess ? (
        <p className={styles.sent} role="status">
          코멘트를 남겼어요. Claude 가 곧 읽어요. 다른 이슈를 작업 중이면 그 일이 끝난 뒤에 읽어요.
        </p>
      ) : (
        <></>
      )}
      {creation.isError ? <QueryErrorNotice error={creation.error} /> : <></>}
    </div>
  );
}
