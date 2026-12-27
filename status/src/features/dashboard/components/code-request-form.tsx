// 고른 코드를 어떻게 고칠지 적어 Claude 에게 보내는 칸. 이슈에 코멘트로 남긴다
import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
} from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { getIssueBranch } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import { getFilesPath, getIssuePath, NEW_ISSUE_PATH } from "@/config/paths";
import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";
import {
  buildCodeRequest,
  getSentCodeRequests,
  makeShortCode,
  REQUEST_TEXT_MAX,
} from "@/features/dashboard/utils/code-request";
import type { IssueDetail } from "@/types/shared";
import { hasClaudeLabel } from "@/utils/claude-label";
import { getRangeLabel, type LineRange } from "@/utils/line-range";
import styles from "./code-request-form.module.css";

// 엔진(dispatch/conversation.py)은 마지막 착수 뒤의 사람 코멘트를 20개까지만 일꾼에게 넘긴다.
const PENDING_REQUESTS_MAX = 20;

// 칸이 열릴 때 초점을 받을 곳. 글 칸, 윗줄까지 넓히기 버튼, 아랫줄까지 넓히기 버튼
export type FormFocus = "field" | "up" | "down";

interface CodeRequestFormProps {
  detail: IssueDetail;
  path: string;
  range: LineRange;
  codeVersion: string;
  lines: string[];
  text: string;
  onTextChange: (text: string) => void;
  focus: FormFocus;
  // 더 넓힐 수 없으면 null
  onGrowUp: (() => void) | null;
  onGrowDown: (() => void) | null;
  onClose: () => void;
}

export function CodeRequestForm({
  detail,
  path,
  range,
  codeVersion,
  lines,
  text,
  onTextChange,
  focus,
  onGrowUp,
  onGrowDown,
  onClose,
}: CodeRequestFormProps) {
  const issueNumber = detail.issue.number;
  const creation = useCreateComment(issueNumber);
  const isSent = creation.isSuccess;
  const blockReason = findBlockReason(detail);
  const shortCode = makeShortCode(lines);
  const fieldId = useId();

  const noticeRef = useRef<HTMLParagraphElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const upRef = useRef<HTMLButtonElement>(null);
  const downRef = useRef<HTMLButtonElement>(null);
  const firstFocusRef = useRef(focus);

  // 칸이 열릴 때와 요청을 보낸 뒤에만 초점을 옮긴다. 안내 글이 떠 있으면 안내 글이 먼저다
  useEffect(() => {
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

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    creation.mutate(
      buildCodeRequest({ path, range, baseCommit: codeVersion, codeLines: lines, text }),
      { onSuccess: () => onTextChange("") },
    );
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
          {detail.issue.state !== "open" && (
            <Link className="button" to={NEW_ISSUE_PATH}>
              새 이슈 맡기기
            </Link>
          )}
          <Button onClick={onClose}>닫기</Button>
        </div>
      </RequestBox>
    );
  }
  return (
    <RequestBox onClose={onClose}>
      <form className={styles.form} onSubmit={send}>
        <p className={styles.picked}>
          <span>
            <code className="data">{path}</code> 의 <strong>{getRangeLabel(range)}</strong>을
            골랐어요.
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
        {shortCode.removedLineCount > 0 && (
          <p className={styles.hint}>
            고른 코드가 길어 요청에는 앞뒤만 실어요. Claude 는 파일에서 {getRangeLabel(range)}{" "}
            전체를 읽어요.
          </p>
        )}
        <label htmlFor={fieldId}>어떻게 고치면 좋을까요?</label>
        <textarea
          ref={fieldRef}
          id={fieldId}
          rows={3}
          required
          maxLength={REQUEST_TEXT_MAX}
          aria-describedby={`${fieldId}-hint`}
          value={text}
          placeholder="예: 이 문구를 「저장했어요」로 바꿔 주세요"
          onChange={(event) => onTextChange(event.target.value)}
        />
        <p id={`${fieldId}-hint`} className={styles.hint}>
          보내면 이슈에 코멘트로 남고, Claude 가 다시 시작해서 고쳐요. 저장소를 고칠 권한이 있는
          사람의 요청만 읽어요.
        </p>
        <div className={styles.actions}>
          <Button onClick={onClose}>닫기</Button>
          <Button
            type="submit"
            data-variant="primary"
            disabled={creation.isPending || text.trim() === ""}
          >
            {creation.isPending ? "보내는 중…" : "요청 보내기"}
          </Button>
        </div>
        {creation.isError && <QueryErrorNotice error={creation.error} />}
      </form>
    </RequestBox>
  );
}

// 요청 칸의 테두리. 안에서 Escape 를 누르면 닫힌다
function RequestBox({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  function closeOnEscape(event: KeyboardEvent) {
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

// 요청을 보내도 Claude 가 읽지 않을 때 그 까닭. 보낼 수 있으면 undefined
function findBlockReason(detail: IssueDetail): string | undefined {
  if (detail.issue.state !== "open") {
    return "닫힌 이슈라 요청을 보내도 Claude 가 읽지 않아요.";
  }
  if (!hasClaudeLabel(detail.issue)) {
    return "claude 라벨이 없는 이슈라 요청을 남겨도 Claude 가 읽지 않아요.";
  }
  const requests = getSentCodeRequests(detail.comments);
  const waitingCount = requests.filter((request) => !request.hasStartAfter).length;
  if (waitingCount >= PENDING_REQUESTS_MAX) {
    return `Claude 가 아직 읽지 않은 요청이 ${waitingCount}개 쌓였어요. 더 쌓이면 오래된 요청이 빠질 수 있어요. Claude 가 다시 시작한 뒤에 더 보내 주세요.`;
  }
  return undefined;
}

// 요청을 보낸 뒤 Claude 가 언제 고치기 시작하는지
function getNextStepText(detail: IssueDetail): string {
  const issueLabels = detail.issue.labels.map((label) => label.name);
  const pullRequestLabels = (detail.pullRequest?.labels ?? []).map((label) => label.name);
  if (issueLabels.includes(EngineLabel.WORKING)) {
    return "Claude 가 지금 하는 작업을 마친 뒤에 다시 시작해서 고쳐요.";
  }
  if (
    pullRequestLabels.includes(EngineLabel.TESTING) ||
    pullRequestLabels.includes(EngineLabel.REVIEWING)
  ) {
    return "Claude 가 테스트나 리뷰를 기다리지 않고 다시 시작해서 고쳐요.";
  }
  return "Claude 가 보통 몇 분 안에 다시 시작해서 고쳐요. 다른 일을 하거나 쉬는 중이면 그 뒤에 시작해요.";
}
