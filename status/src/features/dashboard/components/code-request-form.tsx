import type { UseMutationResult } from "@tanstack/react-query";
import { type ChangeEvent, type FormEvent, type JSX, type KeyboardEvent, type RefObject, useEffect, useId, useRef } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { getIssueBranch } from "@/config/dashboard";
import { NEW_ISSUE_PATH, getFilesPath, getIssuePath } from "@/config/paths";
import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";
import { type ShortCode, REQUEST_TEXT_MAX, buildCodeRequest, makeShortCode } from "@/features/dashboard/utils/code-request";
import { getTextAfterRequest, findCodeRequestBlock } from "@/features/dashboard/utils/code-request-status";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import { type LineRange, getRangeLabel } from "@/utils/line-range";
import styles from "./code-request-form.module.css";

export type FormFocus = "field" | "up" | "down";

export interface CodeRequestFormProps {
  readonly detail: IssueDetail;
  readonly path: string;
  readonly range: LineRange;
  readonly codeVersion: string;
  readonly lines: readonly string[];
  readonly text: string;
  readonly onTextChange: (text: string) => void;
  readonly focus: FormFocus;
  readonly onGrowUp: (() => void) | null;
  readonly onGrowDown: (() => void) | null;
  readonly onClose: () => void;
}

export function CodeRequestForm({ detail, path, range, codeVersion, lines, text, onTextChange, focus, onGrowUp, onGrowDown, onClose }: CodeRequestFormProps): JSX.Element {
  const issueNumber: number = detail.issue.number;
  const creation: UseMutationResult<Comment, Error, string> = useCreateComment(issueNumber);
  const fieldId: string = useId();
  const noticeRef: RefObject<HTMLParagraphElement | null> = useRef<HTMLParagraphElement>(null);
  const fieldRef: RefObject<HTMLTextAreaElement | null> = useRef<HTMLTextAreaElement>(null);
  const upRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
  const downRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
  const excerpt: ShortCode = makeShortCode(lines);
  const blockReason: string | null = findCodeRequestBlock(detail);

  // focus 만 바뀌었을 때 포커스를 옮기지 않으려고 가장 최근 값을 ref 로 읽는다
  const focusRef: RefObject<FormFocus> = useRef<FormFocus>(focus);
  useEffect((): void => {
    focusRef.current = focus;
  });
  useEffect((): void => {
    const openedBy: FormFocus = focusRef.current;
    const growButton: HTMLButtonElement | null = openedBy === "up" ? upRef.current : openedBy === "down" ? downRef.current : null;
    (noticeRef.current ?? (growButton === null || growButton.disabled ? fieldRef.current : growButton))?.focus();
  }, [creation.isSuccess]);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    creation.mutate(
      buildCodeRequest({ path: path, range: range, baseCommit: codeVersion, codeLines: lines, text: text }),
      { onSuccess: (): void => onTextChange("") },
    );
  }

  function closeOnEscape(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "Escape") {
      onClose();
    }
  }

  const closeButton: JSX.Element = <Button onClick={onClose}>닫기</Button>;
  if (creation.isSuccess) {
    return (
      <div className={styles.box} role="group" aria-label="코드 수정 요청" onKeyDown={closeOnEscape}>
        <p ref={noticeRef} className={styles.sent} tabIndex={-1} role="status">
          요청을 남겼어요. {getTextAfterRequest(detail)} 고친 내용은 「커밋」 탭에 올라와요.
        </p>
        <div className={styles.actions}>
          <Link className="button" to={getFilesPath(getIssueBranch(issueNumber))} onClick={onClose}>보낸 요청 보기</Link>
          <Link className="button" to={getIssuePath(issueNumber, "overview")}>진행 상황 보기</Link>
          {closeButton}
        </div>
      </div>
    );
  }
  if (blockReason !== null) {
    return (
      <div className={styles.box} role="group" aria-label="코드 수정 요청" onKeyDown={closeOnEscape}>
        <p ref={noticeRef} className={styles.notice} tabIndex={-1}>{blockReason}</p>
        <div className={styles.actions}>
          {detail.issue.state === "open" ? null : <Link className="button" to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>}
          {closeButton}
        </div>
      </div>
    );
  }
  return (
    <div className={styles.box} role="group" aria-label="코드 수정 요청" onKeyDown={closeOnEscape}>
      <form className={styles.form} onSubmit={submit}>
        <p className={styles.picked}>
          <span><code className="data">{path}</code> 의 <strong>{getRangeLabel(range)}</strong>을 골랐어요.</span>
          <span className={styles.grow}>
            <Button ref={upRef} disabled={onGrowUp === null} onClick={onGrowUp ?? undefined}>윗줄까지 넓히기</Button>
            <Button ref={downRef} disabled={onGrowDown === null} onClick={onGrowDown ?? undefined}>아랫줄까지 넓히기</Button>
          </span>
        </p>
        <pre className={styles.preview} tabIndex={0} role="group" aria-label="고른 코드 미리보기">{excerpt.lines.join("\n")}</pre>
        {excerpt.removedLineCount === 0
          ? null
          : <p className={styles.hint}>고른 코드가 길어 요청에는 앞뒤만 실어요. Claude 는 파일에서 {getRangeLabel(range)} 전체를 읽어요.</p>}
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
          onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => onTextChange(event.target.value)}
        />
        <p id={`${fieldId}-hint`} className={styles.hint}>
          보내면 이슈에 코멘트로 남고, Claude 가 다시 시작해서 고쳐요. 저장소를 고칠 권한이 있는 사람의 요청만 읽어요.
        </p>
        <div className={styles.actions}>
          {closeButton}
          <Button type="submit" data-variant="primary" disabled={creation.isPending || text.trim() === ""}>
            {creation.isPending ? "보내는 중…" : "요청 보내기"}
          </Button>
        </div>
        {creation.isError ? <QueryErrorNotice error={creation.error} /> : null}
      </form>
    </div>
  );
}
