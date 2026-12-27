import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ISSUES_PATH, getIssuePath } from "@/config/paths";
import type { DraftEditorView } from "@/features/dashboard/types/draft-editor-view";
import { hasClaudeLabel } from "@/utils/claude-label";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

function getCreateButtonHint(editor: DraftEditorView): string {
  if (editor.isBusy) {
    return "Claude 가 초안을 고치는 중이에요. 답을 받은 뒤 맡길 수 있어요.";
  }
  if (!editor.isReady) {
    return "본문에 '## 완료 기준' 아래 '- 항목' 이 1개 이상 있어야 맡길 수 있어요.";
  }
  return "맡기면 Claude 가 작업, 테스트, 리뷰까지 이어서 해요.";
}

export function DraftEditorFooter({ editor }: { editor: DraftEditorView }) {
  const canCreateIssue =
    editor.isReady && !editor.isBusy && !editor.isCreatingIssue && editor.createdIssue === null;
  return (
    <>
      <footer className={styles.panelFoot}>
        {editor.createdIssue === null ? (
          <span className={styles.hint}>{getCreateButtonHint(editor)}</span>
        ) : (
          <span className={styles.hint} role="status">
            <Link to={getIssuePath(editor.createdIssue.number, "overview")}>
              #<span className="data">{editor.createdIssue.number}</span> 이슈
            </Link>
            를 만들었어요.
          </span>
        )}
        <Link className="button" to={ISSUES_PATH}>
          취소
        </Link>
        <Button data-variant="primary" disabled={!canCreateIssue} onClick={editor.createIssue}>
          {editor.createdIssue === null ? "이슈로 맡기기" : "맡겼어요"}
        </Button>
      </footer>
      {editor.createError === null ? null : <QueryErrorNotice error={editor.createError} />}
      {editor.createdIssue !== null && !hasClaudeLabel(editor.createdIssue) ? (
        <p role="alert">
          토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요. Claude 가 이 이슈를 맡지 않아요.
        </p>
      ) : null}
    </>
  );
}
