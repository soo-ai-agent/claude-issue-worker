import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, type KeyboardEvent, useEffect, useId, useRef } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { NEW_ISSUE_PATH, branchOfIssue, filesPath, issuePath } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";
import {
  buildCodeRequest, codeRequestsOf, excerptOf, type Excerpt, type LineRange, PENDING_REQUESTS_MAX, rangeLabel, REQUEST_TEXT_MAX,
  type SentCodeRequest,
} from "@/features/dashboard/utils/code-request";
import type { IssueDetail } from "@/types/dashboard";
import type { Comment, Label } from "@/types/github";
import { hasClaudeLabel } from "@/utils/claude-label";
import styles from "@styles/features/dashboard/components/code-request-form.module.css";

/** 칸이 열릴 때 포커스를 둘 곳입니다. 줄을 골라 열었으면 글 칸, 넓히기 버튼으로 범위를 바꿨으면 그 버튼이에요. */
export type FormFocus = "field" | "up" | "down";

interface CodeRequestFormProps {
  readonly detail: IssueDetail;
  readonly path: string;
  readonly range: LineRange;
  // 줄 번호를 센 기준. 커밋의 짧은 번호이거나 "기본 브랜치"
  readonly base: string;
  // 고른 코드. 줄마다 하나
  readonly lines: readonly string[];
  // 적던 글은 부모가 들고 있다. 범위를 바꿔 칸이 다른 줄 아래로 옮겨 가도 남는다
  readonly text: string;
  readonly onTextChange: (text: string) => void;
  readonly focus: FormFocus;
  // 범위를 위나 아래로 한 줄 넓힌다. 더 넓힐 줄이 없으면 null
  readonly onGrowUp: (() => void) | null;
  readonly onGrowDown: (() => void) | null;
  readonly onClose: () => void;
}

const hasLabel = (labels: readonly Label[], ...names: readonly string[]): boolean =>
  labels.some((label: Label) => names.includes(label.name));

// 요청할 수 없는 까닭. 엔진(dispatch)은 claude 라벨이 붙은 열린 이슈만 보고, 마지막 착수 뒤의 사람 코멘트를 정해진 수까지만 일꾼에게 넘긴다
function blockedReason(detail: IssueDetail): string | null {
  if (detail.issue.state !== "open") {
    return "닫힌 이슈라 여기서 보낸 요청은 Claude 가 읽지 않아요. 더 고칠 것이 있으면 새 이슈로 맡겨 주세요.";
  }
  if (!hasClaudeLabel(detail.issue)) {
    return "claude 라벨이 없는 이슈라 요청을 남겨도 Claude 가 읽지 않아요.";
  }
  const waiting: number = codeRequestsOf(detail.comments).filter((request: SentCodeRequest) => !request.hasStartAfter).length;
  return waiting >= PENDING_REQUESTS_MAX
    ? `Claude 가 아직 읽지 않은 요청이 ${waiting}개 쌓였어요. 더 쌓이면 오래된 요청이 빠질 수 있어요. Claude 가 다시 시작한 뒤에 더 보내 주세요.`
    : null;
}

// 보낸 뒤에 엔진이 하는 일. 착수(dispatch)는 이 이슈가 작업 중이면 끝난 뒤에, 다른 이슈가 작업 중이거나 한도에 걸렸으면 그 뒤에 다시 착수한다.
// PR 의 테스트나 리뷰는 기다리지 않는다
function afterSendText(detail: IssueDetail): string {
  if (hasLabel(detail.issue.labels, EngineLabel.WORKING)) {
    return "지금 Claude 가 이 이슈를 작업하는 중이에요. 그 작업이 끝난 뒤에 다시 시작해서 이 요청을 읽고 고쳐요.";
  }
  if (hasLabel(detail.pullRequest?.labels ?? [], EngineLabel.TESTING, EngineLabel.REVIEWING)) {
    return "지금 이 이슈의 테스트나 리뷰가 도는 중이에요. Claude 는 그것이 끝나길 기다리지 않고 다시 시작해서 이 요청을 읽고 고쳐요.";
  }
  return "Claude 가 보통 몇 분 안에 이 이슈를 다시 시작해서 이 요청을 읽고 고쳐요. 다른 이슈를 작업하는 중이거나 사용 한도에 걸려 쉬는 중이면 그 뒤에 시작해요.";
}

/**
 * 고른 코드로 여는 요청 칸입니다(커밋 화면은 고른 줄 아래, 「파일」 화면은 띄운 창). 이슈에 「✏️ 코드 수정 요청」 코멘트 하나를 남겨요.
 *
 * 엔진은 claude 라벨이 붙은 열린 이슈에서, 저장소를 고칠 권한이 있는 사람의 코멘트만 읽고 다시 착수합니다.
 * 그 밖의 이슈에는 칸 대신 안내를 보여 줘요.
 */
export function CodeRequestForm(props: CodeRequestFormProps): JSX.Element {
  const { detail, path, range, base, lines, text, onTextChange, focus, onGrowUp, onGrowDown, onClose } = props;
  const issueNumber: number = detail.issue.number;
  const create: UseMutationResult<Comment, Error, string> = useCreateComment(issueNumber);
  const fieldId: string = useId();
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const upRef = useRef<HTMLButtonElement>(null);
  const downRef = useRef<HTMLButtonElement>(null);
  const excerpt: Excerpt = excerptOf(lines);
  const blocked: string | null = blockedReason(detail);

  // 줄을 골라 열었으면 바로 적을 수 있게 글 칸으로, 넓히기 버튼으로 열었으면 이어서 누를 수 있게 그 버튼으로 옮긴다.
  // 보낼 수 없는 이슈나 보낸 뒤에는 안내 문장으로 옮겨 화면 낭독기가 그 문장을 읽게 한다
  // 칸이 열릴 때와 보낸 직후에만 옮긴다. 그 사이 focus 만 바뀐 것으로는 옮기지 않으려고, 가장 최근 값을 ref 로 읽는다
  const focusRef = useRef<FormFocus>(focus);
  useEffect(() => {
    focusRef.current = focus;
  });
  useEffect(() => {
    const opened: FormFocus = focusRef.current;
    const grown: HTMLButtonElement | null = opened === "up" ? upRef.current : opened === "down" ? downRef.current : null;
    (noticeRef.current ?? (grown === null || grown.disabled ? fieldRef.current : grown))?.focus();
  }, [create.isSuccess]);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    create.mutate(
      buildCodeRequest({ path: path, range: range, base: base, lines: lines, text: text }),
      { onSuccess: (): void => onTextChange("") },
    );
  }

  function closeOnEscape(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "Escape") {
      onClose();
    }
  }

  const closeButton: JSX.Element = <button type="button" onClick={onClose}>닫기</button>;
  if (create.isSuccess) {
    return (
      <div className={styles.box} role="group" aria-label="코드 수정 요청" onKeyDown={closeOnEscape}>
        <p ref={noticeRef} className={styles.sent} tabIndex={-1} role="status">
          요청을 남겼어요. {afterSendText(detail)} 고친 내용은 「커밋」 탭에 새로 올라와요.
        </p>
        <div className={styles.actions}>
          {/* 같은 화면에 머물 수 있어 칸도 닫는다 */}
          <Link className="button" to={filesPath(branchOfIssue(issueNumber))} onClick={onClose}>보낸 요청 보기</Link>
          <Link className="button" to={issuePath(issueNumber, "overview")}>진행 상황 보기</Link>
          {closeButton}
        </div>
      </div>
    );
  }
  if (blocked !== null) {
    return (
      <div className={styles.box} role="group" aria-label="코드 수정 요청" onKeyDown={closeOnEscape}>
        <p ref={noticeRef} className={styles.notice} tabIndex={-1}>{blocked}</p>
        <div className={styles.actions}>
          {detail.issue.state === "open" ? null : <Link className="button" to={NEW_ISSUE_PATH}>새 이슈 만들기</Link>}
          {closeButton}
        </div>
      </div>
    );
  }
  return (
    <div className={styles.box} role="group" aria-label="코드 수정 요청" onKeyDown={closeOnEscape}>
      <form className={styles.form} onSubmit={submit}>
        <p className={styles.picked}>
          <span><code className="data">{path}</code> 의 <strong>{rangeLabel(range)}</strong>을 골랐어요.</span>
          <span className={styles.grow}>
            <button ref={upRef} type="button" disabled={onGrowUp === null} onClick={onGrowUp ?? undefined}>윗줄까지 넓히기</button>
            <button ref={downRef} type="button" disabled={onGrowDown === null} onClick={onGrowDown ?? undefined}>아랫줄까지 넓히기</button>
          </span>
        </p>
        <pre className={styles.preview} tabIndex={0} role="group" aria-label="고른 코드 미리보기">{excerpt.lines.join("\n")}</pre>
        {excerpt.omitted === 0
          ? null
          : <p className={styles.hint}>고른 코드가 길어 요청에는 앞뒤만 실어요. Claude 는 파일에서 {rangeLabel(range)} 전체를 읽어요.</p>}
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
          onChange={(event): void => onTextChange(event.target.value)}
        />
        <p id={`${fieldId}-hint`} className={styles.hint}>
          보내면 이 이슈에 글(코멘트)로 남고, Claude 가 이슈를 다시 시작해서 고쳐요. 이 저장소를 고칠 권한이 있는 사람의 요청만 읽어요.
        </p>
        <div className={styles.actions}>
          {closeButton}
          <button type="submit" data-variant="primary" disabled={create.isPending || text.trim() === ""}>
            {create.isPending ? "보내는 중…" : "요청 보내기"}
          </button>
        </div>
        {create.isError ? <QueryErrorNotice error={create.error} /> : null}
      </form>
    </div>
  );
}
