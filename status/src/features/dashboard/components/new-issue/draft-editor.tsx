// 오른쪽 칸. Claude 가 쓴 초안의 제목과 본문을 고치고, 이슈로 맡긴다
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import formStyles from "@/components/ui/form.module.css";
import { MarkdownEditor, MarkdownView } from "@/components/ui/markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { ISSUES_PATH, TOKEN_PATH, getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import { BodyMode } from "@/features/dashboard/types";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import { boardOptions } from "@/lib/github/board";
import { createIssue } from "@/lib/github/issue";
import { saveThreadIssue, threadsOptions } from "@/lib/github/workspace";
import type { Issue } from "@/types/github";
import { StatusTone } from "@/types/shared";
import { hasClaudeLabel } from "@/utils/claude-label";
import { getShortTimeText } from "@/utils/time";

const BODY_MODE_TEXT: Record<BodyMode, string> = {
  [BodyMode.PREVIEW]: "미리 보기",
  [BodyMode.EDIT]: "직접 고치기",
};

// 직접 쓰는 사람에게 넣어 주는 뼈대. Claude 가 초안에 꼭 쓰는 두 절이고, 빈 항목은 완료 기준으로 세지 않는다
const BODY_TEMPLATE = "## 목표\n\n\n## 완료 기준\n\n- [ ] ";

interface DraftEditorProps {
  threadId: string;
  // 이 대화로 이미 만든 이슈의 번호. 없으면 null
  threadIssue: number | null;
  title: string;
  onChangeTitle: (title: string) => void;
  body: string;
  onChangeBody: (body: string) => void;
  bodyMode: BodyMode;
  onChangeBodyMode: (mode: BodyMode) => void;
  receivedAt: string | null;
  // 대화를 읽는 중인가. 다 읽기 전에는 이미 이슈로 맡긴 대화인지 모른다
  isLoading: boolean;
  isBusy: boolean;
  onRemoveSavedDraft: () => void;
}

export function DraftEditor({
  threadId,
  threadIssue,
  title,
  onChangeTitle,
  body,
  onChangeBody,
  bodyMode,
  onChangeBodyMode,
  receivedAt,
  isLoading,
  isBusy,
  onRemoveSavedDraft,
}: DraftEditorProps) {
  const checklistCount = readChecklist(body).length;
  const isReady = title.trim() !== "" && checklistCount > 0;
  const isEmpty = title === "" && body === "";
  const hasBody = body.trim() !== "";
  let shownMode = bodyMode;
  if (isBusy) {
    // Claude 가 답하는 동안 고친 글은 새 초안이 덮는다. 그동안에는 고치지 못하게 보기만 한다
    shownMode = BodyMode.PREVIEW;
  } else if (!hasBody) {
    // 본문이 비면 미리 볼 것이 없어 고치는 칸을 보인다
    shownMode = BodyMode.EDIT;
  }

  function changeBody(newBody: string) {
    onChangeBody(newBody);
    onChangeBodyMode(BodyMode.EDIT);
  }

  return (
    <section className={styles.panel} aria-label="이슈 초안">
      <header className={styles.panelHead}>
        <h3>이슈 초안</h3>
        <StatusBadge
          tone={isReady ? StatusTone.OK : StatusTone.IDLE}
          label={getStatusText(isEmpty, checklistCount, receivedAt)}
        />
      </header>
      <div className={styles.draft}>
        <label className={formStyles.field}>
          <span>제목</span>
          <input
            value={title}
            placeholder="Claude 가 초안을 쓰면 채워져요"
            disabled={isBusy}
            onChange={(event) => onChangeTitle(event.target.value)}
          />
        </label>
        <div className={`${formStyles.field} ${styles.bodyField}`}>
          <div className={styles.bodyHead}>
            <span id="draft-body-label">본문</span>
            {!hasBody && !isBusy && (
              <Button className={styles.template} onClick={() => changeBody(BODY_TEMPLATE)}>
                양식 넣기
              </Button>
            )}
            <div className={styles.modes} role="group" aria-label="본문 보기 방식">
              {Object.values(BodyMode).map((mode) => (
                <Button
                  key={mode}
                  aria-pressed={shownMode === mode}
                  disabled={isBusy || (mode === BodyMode.PREVIEW && !hasBody)}
                  onClick={() => onChangeBodyMode(mode)}
                >
                  {BODY_MODE_TEXT[mode]}
                </Button>
              ))}
            </div>
          </div>
          {shownMode === BodyMode.PREVIEW ? (
            <div
              className={styles.preview}
              tabIndex={0}
              role="region"
              aria-labelledby="draft-body-label"
            >
              {hasBody ? (
                <MarkdownView text={body} />
              ) : (
                <p className={formStyles.hint}>Claude 가 초안을 쓰는 중이에요.</p>
              )}
            </div>
          ) : (
            <MarkdownEditor
              label="이슈 본문"
              value={body}
              onChange={changeBody}
              height="100%"
              placeholder="직접 써도 돼요."
            />
          )}
        </div>
      </div>
      <CreateIssueFooter
        threadId={threadId}
        threadIssue={threadIssue}
        title={title}
        body={body}
        checklistCount={checklistCount}
        isReady={isReady}
        isLoading={isLoading}
        isBusy={isBusy}
        onRemoveSavedDraft={onRemoveSavedDraft}
      />
    </section>
  );
}

function getStatusText(
  isEmpty: boolean,
  checklistCount: number,
  receivedAt: string | null,
): string {
  if (receivedAt !== null) {
    return `완료 기준 ${checklistCount}개 · ${getShortTimeText(receivedAt)} 받음`;
  }
  if (isEmpty) {
    return "아직 없어요";
  }
  return `완료 기준 ${checklistCount}개`;
}

interface CreateIssueFooterProps {
  threadId: string;
  threadIssue: number | null;
  title: string;
  body: string;
  checklistCount: number;
  isReady: boolean;
  isLoading: boolean;
  isBusy: boolean;
  onRemoveSavedDraft: () => void;
}

function CreateIssueFooter({
  threadId,
  threadIssue,
  title,
  body,
  checklistCount,
  isReady,
  isLoading,
  isBusy,
  onRemoveSavedDraft,
}: CreateIssueFooterProps) {
  const queryClient = useQueryClient();
  const creation = useMutation({
    mutationFn: createIssue,
    onSuccess: async (issue) => {
      onRemoveSavedDraft();
      await queryClient.invalidateQueries({ queryKey: boardOptions().queryKey });
      void markThread(issue);
    },
  });
  const createdIssue = creation.data;
  // 방금 만든 이슈가 없으면 전에 이 대화로 만든 이슈를 쓴다. 한 대화로 이슈를 두 번 만들지 않는다
  const issueNumber = createdIssue?.number ?? threadIssue;
  const canCreate = isReady && !isLoading && !isBusy && !creation.isPending;

  // ponytail: 대화에 「이슈로 만듦」을 적지 못해도 이슈는 이미 생겼으니 성공으로 둔다.
  // 그때는 이 대화를 다시 열면 맡기기 버튼이 다시 켜진다
  async function markThread(issue: Issue) {
    try {
      await saveThreadIssue(ISSUE_DRAFT_WORKSPACE, threadId, issue.number);
    } catch {
      return;
    }
    await queryClient.invalidateQueries({
      queryKey: threadsOptions(ISSUE_DRAFT_WORKSPACE).queryKey,
    });
  }

  if (issueNumber === null) {
    return (
      <>
        <footer className={styles.panelFoot}>
          <span className={styles.hint}>{getCreateHint(title, body, checklistCount, isBusy)}</span>
          <Link className="button" to={ISSUES_PATH} onClick={onRemoveSavedDraft}>
            취소
          </Link>
          <Button
            data-variant="primary"
            disabled={!canCreate}
            onClick={() => creation.mutate({ title: title.trim(), body })}
          >
            이슈로 맡기기
          </Button>
        </footer>
        {creation.error !== null && <QueryErrorNotice error={creation.error} />}
      </>
    );
  }
  if (createdIssue !== undefined && !hasClaudeLabel(createdIssue)) {
    return (
      <>
        <footer className={styles.panelFoot}>
          <span ref={focusNotice} className={styles.hint} tabIndex={-1} role="status">
            #<span className="data">{issueNumber}</span> 이슈를 만들었지만 Claude 가 맡지 않아요.
          </span>
          <Link className="button" data-variant="primary" to={TOKEN_PATH}>
            토큰 바꾸기
          </Link>
        </footer>
        <p role="alert">
          토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요. 쓰기 권한이 있는 토큰으로 바꾼 뒤 GitHub
          에서 claude 라벨을 붙여 주세요.{" "}
          <a href={createdIssue.html_url} target="_blank" rel="noopener noreferrer">
            GitHub 에서 이슈 열기(새 탭)
          </a>
        </p>
      </>
    );
  }
  const isJustCreated = createdIssue !== undefined;
  return (
    <footer className={styles.panelFoot}>
      <span
        ref={isJustCreated ? focusNotice : undefined}
        className={styles.hint}
        tabIndex={-1}
        role="status"
      >
        #<span className="data">{issueNumber}</span> 이슈로 맡겼어요.{" "}
        {isJustCreated ? "차례가 오면 Claude 가 시작해요." : "다른 일은 새 대화로 시작해 주세요."}
      </span>
      <Link className="button" data-variant="primary" to={getIssuePath(issueNumber, "overview")}>
        진행 상황 보기
      </Link>
    </footer>
  );
}

// 맡기기 버튼이 사라지므로 초점을 결과 알림으로 옮긴다
function focusNotice(notice: HTMLElement | null) {
  notice?.focus();
}

function getCreateHint(
  title: string,
  body: string,
  checklistCount: number,
  isBusy: boolean,
): string {
  if (isBusy) {
    return "Claude 가 초안을 고치는 중이에요. 답을 받은 뒤 고치거나 맡길 수 있어요.";
  }
  if (title === "" && body === "") {
    return "왼쪽에 하고 싶은 일을 적으면 Claude 가 완료 기준까지 써 줘요. 직접 써도 돼요.";
  }
  if (checklistCount === 0) {
    return "본문에 '## 완료 기준' 아래 '- 항목' 이 1개 이상 있어야 맡길 수 있어요.";
  }
  if (title.trim() === "") {
    return "제목을 적어야 맡길 수 있어요.";
  }
  return "맡기면 Claude 가 작업, 테스트, 리뷰까지 이어서 해요.";
}
