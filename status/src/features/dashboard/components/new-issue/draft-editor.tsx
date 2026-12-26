import type { ChangeEvent, JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { MarkdownEditor, MarkdownView } from "@/components/ui/markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUES_PATH, getIssuePath } from "@/config/paths";
import { BodyMode } from "@/features/dashboard/types/body-mode";
import type { DraftEditorView } from "@/features/dashboard/types/draft-editor-view";
import { StatusTone } from "@/types/status-tone";
import { hasClaudeLabel } from "@/utils/claude-label";
import { getShortTimeText } from "@/utils/time";
import formStyles from "@/components/ui/form.module.css";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

const BODY_MODE_TEXT: Record<BodyMode, string> = {
  [BodyMode.PREVIEW]: "미리 보기",
  [BodyMode.EDIT]: "직접 고치기",
};

function getDraftStatusText(editor: DraftEditorView): string {
  if (editor.receivedAt === null && editor.title === "" && editor.body === "") {
    return "아직 없어요";
  }
  return `완료 기준 ${editor.checklistCount}개${editor.receivedAt === null ? "" : ` · ${getShortTimeText(editor.receivedAt)} 받음`}`;
}

function getCreateButtonHint(editor: DraftEditorView): string {
  if (editor.isBusy) {
    return "Claude 가 초안을 고치는 중이에요. 답을 받은 뒤 맡길 수 있어요.";
  }
  return editor.isReady ? "맡기면 Claude 가 작업, 테스트, 리뷰까지 이어서 해요." : "본문에 '## 완료 기준' 아래 '- 항목' 이 1개 이상 있어야 맡길 수 있어요.";
}

export function DraftEditor({ editor }: { readonly editor: DraftEditorView }): JSX.Element {
  return (
    <section className={styles.panel} aria-label="이슈 초안">
      <header className={styles.panelHead}>
        <h3>이슈 초안</h3>
        <StatusBadge tone={editor.isReady ? StatusTone.OK : StatusTone.IDLE} label={getDraftStatusText(editor)} />
      </header>
      <div className={styles.draft}>
        <label className={formStyles.field}>
          <span>제목</span>
          <input value={editor.title} placeholder="Claude 가 초안을 쓰면 채워져요" onChange={(event: ChangeEvent<HTMLInputElement>): void => editor.changeTitle(event.target.value)} />
        </label>
        <div className={`${formStyles.field} ${styles.bodyField}`}>
          <div className={styles.bodyHead}>
            <span id="draft-body-label">본문</span>
            <div className={styles.modes} role="group" aria-label="본문 보기 방식">
              {Object.values(BodyMode).map((mode: BodyMode): JSX.Element => (
                <Button
                  key={mode}
                  aria-pressed={editor.bodyMode === mode}
                  disabled={mode === BodyMode.PREVIEW && editor.body.trim() === ""}
                  onClick={(): void => editor.changeBodyMode(mode)}
                >
                  {BODY_MODE_TEXT[mode]}
                </Button>
              ))}
            </div>
          </div>
          {editor.bodyMode === BodyMode.PREVIEW
            ? (
              <div className={styles.preview} tabIndex={0} role="region" aria-labelledby="draft-body-label">
                <MarkdownView text={editor.body} />
              </div>
            )
            : <MarkdownEditor label="이슈 본문" value={editor.body} onChange={editor.changeBody} height="100%" placeholder="직접 써도 돼요." />}
        </div>
      </div>
      <footer className={styles.panelFoot}>
        {editor.createdIssue === null
          ? <span className={styles.hint}>{getCreateButtonHint(editor)}</span>
          : (
            <span className={styles.hint} role="status">
              <Link to={getIssuePath(editor.createdIssue.number, "overview")}>#<span className="data">{editor.createdIssue.number}</span> 이슈</Link>를 만들었어요.
            </span>
          )}
        <Link className="button" to={ISSUES_PATH}>취소</Link>
        <Button data-variant="primary" disabled={!editor.isReady || editor.isBusy || editor.isCreatingIssue || editor.createdIssue !== null} onClick={editor.createIssue}>
          {editor.createdIssue === null ? "이슈로 맡기기" : "맡겼어요"}
        </Button>
      </footer>
      {editor.createError === null ? null : <QueryErrorNotice error={editor.createError} />}
      {editor.createdIssue !== null && !hasClaudeLabel(editor.createdIssue)
        ? <p role="alert">토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요. Claude 가 이 이슈를 맡지 않아요.</p>
        : null}
    </section>
  );
}
