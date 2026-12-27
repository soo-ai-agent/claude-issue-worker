// 오른쪽 칸. Claude 가 쓴 초안의 제목과 본문을 고치고, 이슈로 맡긴다
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import formStyles from "@/components/ui/form.module.css";
import { MarkdownEditor, MarkdownView } from "@/components/ui/markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { ISSUES_PATH, getIssuePath } from "@/config/paths";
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

interface DraftEditorProps {
  threadId: string;
  title: string;
  onChangeTitle: (title: string) => void;
  body: string;
  onChangeBody: (body: string) => void;
  bodyMode: BodyMode;
  onChangeBodyMode: (mode: BodyMode) => void;
  receivedAt: string | null;
  isBusy: boolean;
}

export function DraftEditor({
  threadId,
  title,
  onChangeTitle,
  body,
  onChangeBody,
  bodyMode,
  onChangeBodyMode,
  receivedAt,
  isBusy,
}: DraftEditorProps) {
  const checklistCount = readChecklist(body).length;
  const isReady = title.trim() !== "" && checklistCount > 0;
  const isEmpty = title === "" && body === "";
  // 본문이 비면 미리 볼 것이 없어 고치는 칸을 보인다
  const hasBody = body.trim() !== "";
  const shownMode = hasBody ? bodyMode : BodyMode.EDIT;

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
            onChange={(event) => onChangeTitle(event.target.value)}
          />
        </label>
        <div className={`${formStyles.field} ${styles.bodyField}`}>
          <div className={styles.bodyHead}>
            <span id="draft-body-label">본문</span>
            <div className={styles.modes} role="group" aria-label="본문 보기 방식">
              {Object.values(BodyMode).map((mode) => (
                <Button
                  key={mode}
                  aria-pressed={shownMode === mode}
                  disabled={mode === BodyMode.PREVIEW && !hasBody}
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
              <MarkdownView text={body} />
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
        title={title}
        body={body}
        isReady={isReady}
        isBusy={isBusy}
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
  title: string;
  body: string;
  isReady: boolean;
  isBusy: boolean;
}

function CreateIssueFooter({ threadId, title, body, isReady, isBusy }: CreateIssueFooterProps) {
  const queryClient = useQueryClient();
  const creation = useMutation({
    mutationFn: createIssue,
    onSuccess: async (issue) => {
      await queryClient.invalidateQueries({ queryKey: boardOptions().queryKey });
      void markThread(issue);
    },
  });
  const createdIssue = creation.data;
  const canCreate = isReady && !isBusy && !creation.isPending && createdIssue === undefined;

  // ponytail: 대화에 「이슈로 만듦」을 적지 못해도 이슈는 이미 생겼으니 성공으로 둔다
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

  return (
    <>
      <footer className={styles.panelFoot}>
        {createdIssue === undefined ? (
          <span className={styles.hint}>{getCreateHint(isReady, isBusy)}</span>
        ) : (
          <span className={styles.hint} role="status">
            <Link to={getIssuePath(createdIssue.number, "overview")}>
              #<span className="data">{createdIssue.number}</span> 이슈
            </Link>
            를 만들었어요.
          </span>
        )}
        <Link className="button" to={ISSUES_PATH}>
          취소
        </Link>
        <Button
          data-variant="primary"
          disabled={!canCreate}
          onClick={() => creation.mutate({ title: title.trim(), body })}
        >
          {createdIssue === undefined ? "이슈로 맡기기" : "맡겼어요"}
        </Button>
      </footer>
      {creation.error !== null && <QueryErrorNotice error={creation.error} />}
      {createdIssue !== undefined && !hasClaudeLabel(createdIssue) && (
        <p role="alert">
          토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요. Claude 가 이 이슈를 맡지 않아요.
        </p>
      )}
    </>
  );
}

function getCreateHint(isReady: boolean, isBusy: boolean): string {
  if (isBusy) {
    return "Claude 가 초안을 고치는 중이에요. 답을 받은 뒤 맡길 수 있어요.";
  }
  if (!isReady) {
    return "본문에 '## 완료 기준' 아래 '- 항목' 이 1개 이상 있어야 맡길 수 있어요.";
  }
  return "맡기면 Claude 가 작업, 테스트, 리뷰까지 이어서 해요.";
}
