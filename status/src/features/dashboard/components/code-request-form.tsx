import type { UseMutationResult } from "@tanstack/react-query";
import type { Comment } from "@/types/github/comment";
import { type Dispatch, type KeyboardEvent, type ReactNode, type SetStateAction, useEffect, useRef, type JSX, type RefObject } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { getIssueBranch } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import { getFilesPath, getIssuePath, NEW_ISSUE_PATH } from "@/config/paths";
import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";
import { buildCodeRequest, makeShortCode, REQUEST_TEXT_MAX, type ShortCode } from "@/features/dashboard/utils/code-request";
import { getLabelNames } from "@/features/dashboard/utils/stage";
import { addUnsentText } from "@/features/dashboard/utils/unsent-text";
import { PromptComposer } from "@/features/prompt/components/prompt-composer";
import type { PromptOptions } from "@/features/prompt/types/prompt-options";
import { addPromptOptions } from "@/features/prompt/utils/prompt-options";
import { AgentPart } from "@/features/skills/types/agent-part";
import type { IssueDetail } from "@/types/issue-detail";
import { hasClaudeLabel } from "@/utils/claude-label";
import { getRepliesAfterStart } from "@/utils/comment-kind";
import { getRangeLabel, type LineRange } from "@/utils/line-range";
import styles from "./code-request-form.module.css";

// dispatch/conversation.py 의 같은 이름과 값이 같아야 한다. 넘친 코멘트는 엔진이 읽지 않는다
const MAX_NEW_HUMAN_COMMENTS_IN_PROMPT: number = 20;

export type FormFocus = "field" | "up" | "down";

interface CodeRequestFormProps {
  detail: IssueDetail;
  path: string;
  range: LineRange;
  codeVersion: string;
  lines: string[];
  text: string;
  onTextChange: Dispatch<SetStateAction<string>>;
  focus: FormFocus;
  onGrowUp: (() => void) | null;
  onGrowDown: (() => void) | null;
  onClose: () => void;
}

export function CodeRequestForm({ detail, path, range, codeVersion, lines, text, onTextChange, focus, onGrowUp, onGrowDown, onClose }: CodeRequestFormProps): JSX.Element {
  const issueNumber: number = detail.issue.number;
  const creation: UseMutationResult<Comment, Error, string> = useCreateComment(issueNumber);
  const isSent: boolean = creation.isSuccess;
  const blockReason: string | undefined = findBlockReason(detail);
  const shortCode: ShortCode = makeShortCode(lines);

  const noticeRef: RefObject<HTMLParagraphElement | null> = useRef<HTMLParagraphElement>(null);
  const fieldRef: RefObject<HTMLTextAreaElement | null> = useRef<HTMLTextAreaElement>(null);
  const upRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
  const downRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
  const firstFocusRef: RefObject<FormFocus> = useRef(focus);

  useEffect((): void => {
    let growButton: HTMLButtonElement | null = null;
    if (firstFocusRef.current === "up") {
      growButton = upRef.current;
    }
    if (firstFocusRef.current === "down") {
      growButton = downRef.current;
    }

    if (noticeRef.current !== null) {
      noticeRef.current.focus();
    } else if (growButton === null || growButton.disabled) {
      fieldRef.current?.focus();
    } else {
      growButton.focus();
    }
  }, [isSent]);

  async function send(options: PromptOptions): Promise<void> {
    const request: string = buildCodeRequest({
      path,
      range,
      baseCommit: codeVersion,
      codeLines: lines,
      text,
    });
    onTextChange("");
    try {
      await creation.mutateAsync(addPromptOptions(request, options));
    } catch {
      // mutate 의 onError 는 보내는 사이에 이 칸이 닫히면 불리지 않아 글을 되돌리지 못한다
      onTextChange((typedText: string): string => addUnsentText(typedText, text));
    }
  }

  if (isSent) {
    return (
      <RequestBox onClose={onClose}>
        <p ref={noticeRef} className={styles.sent} tabIndex={-1} role="status">
          요청을 남겼어요. {getNextStepText(detail)} 고친 내용은 「커밋」 탭에 올라와요.
        </p>
        <div className={styles.actions}>
          <Link className="button" to={getFilesPath(getIssueBranch(issueNumber))} onClick={onClose}>
            보낸 요청 보기
          </Link>
          <Link className="button" to={getIssuePath(issueNumber, "overview")}>
            진행 상황 보기
          </Link>
          <Button onClick={onClose}>닫기</Button>
        </div>
      </RequestBox>
    );
  }
  if (blockReason !== undefined) {
    return (
      <RequestBox onClose={onClose}>
        <p ref={noticeRef} className={styles.notice} tabIndex={-1}>
          {blockReason}
        </p>
        <div className={styles.actions}>
          {detail.issue.state !== "open" ? (
            <Link className="button" to={NEW_ISSUE_PATH}>
              새 이슈 맡기기
            </Link>
          ) : (
            <></>
          )}
          <Button onClick={onClose}>닫기</Button>
        </div>
      </RequestBox>
    );
  }
  return (
    <RequestBox onClose={onClose}>
      <div className={styles.form}>
        <p className={styles.picked}>
          <span>
            <code className="data">{path}</code> 의 <strong>{getRangeLabel(range)}</strong>을 골랐어요.
          </span>
          <span className={styles.grow}>
            <Button ref={upRef} disabled={onGrowUp === null} onClick={onGrowUp ?? undefined}>
              윗줄까지 넓히기
            </Button>
            <Button ref={downRef} disabled={onGrowDown === null} onClick={onGrowDown ?? undefined}>
              아랫줄까지 넓히기
            </Button>
          </span>
        </p>
        <pre className={styles.preview} tabIndex={0} role="group" aria-label="고른 코드 미리보기">
          {shortCode.lines.join("\n")}
        </pre>
        {shortCode.removedLineCount > 0 ? <p className={styles.hint}>고른 코드가 길어 요청에는 앞뒤만 실어요. Claude 는 파일에서 {getRangeLabel(range)} 전체를 읽어요.</p> : <></>}
        <PromptComposer
          part={AgentPart.WORK}
          isInsideClippingBox
          fieldRef={fieldRef}
          label="어떻게 고치면 좋을까요?"
          maxLength={REQUEST_TEXT_MAX}
          value={text}
          onChange={onTextChange}
          placeholder="예: 이 문구를 「저장했어요」로 바꿔 주세요"
          hint="보내면 이슈에 코멘트로 남고, Claude 가 다시 시작해서 고쳐요. 저장소를 고칠 권한이 있는 사람의 요청만 읽어요."
          canSend={!creation.isPending}
          onSend={send}
          submitLabel={creation.isPending ? "보내는 중…" : "요청 보내기"}
          actions={<Button onClick={onClose}>닫기</Button>}
        />
        {creation.isError ? <QueryErrorNotice error={creation.error} /> : <></>}
      </div>
    </RequestBox>
  );
}

function RequestBox({ onClose, children }: { onClose: () => void; children: ReactNode }): JSX.Element {
  function closeOnEscape(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      onClose();
    }
  }

  return (
    <div className={styles.box} role="group" aria-label="코드 수정 요청" onKeyDown={closeOnEscape}>
      {children}
    </div>
  );
}

function findBlockReason(detail: IssueDetail): string | undefined {
  if (detail.issue.state !== "open") {
    return "닫힌 이슈라 요청을 보내도 Claude 가 읽지 않아요.";
  }
  if (!hasClaudeLabel(detail.issue)) {
    return "claude 라벨이 없는 이슈라 요청을 남겨도 Claude 가 읽지 않아요.";
  }
  const waitingCount: number = getRepliesAfterStart(detail.comments).length;
  if (waitingCount >= MAX_NEW_HUMAN_COMMENTS_IN_PROMPT) {
    return `Claude 가 아직 읽지 않은 코멘트가 ${waitingCount}개 쌓였어요. 더 쌓이면 오래된 코멘트가 빠질 수 있어요. Claude 가 다시 시작한 뒤에 더 보내 주세요.`;
  }
  return undefined;
}

function getNextStepText(detail: IssueDetail): string {
  const issueLabels: string[] = getLabelNames(detail.issue.labels);
  const pullRequestLabels: string[] = getLabelNames(detail.pullRequest?.labels ?? []);
  if (issueLabels.includes(EngineLabel.WORKING)) {
    return "Claude 가 지금 하는 작업을 마친 뒤에 다시 시작해서 고쳐요.";
  }
  if (pullRequestLabels.includes(EngineLabel.TESTING) || pullRequestLabels.includes(EngineLabel.REVIEWING)) {
    return "Claude 가 테스트나 리뷰를 기다리지 않고 다시 시작해서 고쳐요.";
  }
  return "Claude 가 보통 몇 분 안에 다시 시작해서 고쳐요. 다른 일을 하거나 쉬는 중이면 그 뒤에 시작해요.";
}
