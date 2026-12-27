import { Button } from "@/components/ui/button";
import { MarkdownEditor, MarkdownView } from "@/components/ui/markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import { DraftEditorFooter } from "@/features/dashboard/components/new-issue/draft-editor-footer";
import { BodyMode } from "@/features/dashboard/types/body-mode";
import type { DraftEditorView } from "@/features/dashboard/types/draft-editor-view";
import { StatusTone } from "@/types/status-tone";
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
  const checklistText = `완료 기준 ${editor.checklistCount}개`;
  if (editor.receivedAt === null) {
    return checklistText;
  }
  return `${checklistText} · ${getShortTimeText(editor.receivedAt)} 받음`;
}

export function DraftEditor({ editor }: { editor: DraftEditorView }) {
  return (
    <section className={styles.panel} aria-label="이슈 초안">
      <header className={styles.panelHead}>
        <h3>이슈 초안</h3>
        <StatusBadge
          tone={editor.isReady ? StatusTone.OK : StatusTone.IDLE}
          label={getDraftStatusText(editor)}
        />
      </header>
      <div className={styles.draft}>
        <label className={formStyles.field}>
          <span>제목</span>
          <input
            value={editor.title}
            placeholder="Claude 가 초안을 쓰면 채워져요"
            onChange={(event) => editor.changeTitle(event.target.value)}
          />
        </label>
        <div className={`${formStyles.field} ${styles.bodyField}`}>
          <div className={styles.bodyHead}>
            <span id="draft-body-label">본문</span>
            <div className={styles.modes} role="group" aria-label="본문 보기 방식">
              {Object.values(BodyMode).map((mode) => (
                <Button
                  key={mode}
                  aria-pressed={editor.bodyMode === mode}
                  disabled={mode === BodyMode.PREVIEW && editor.body.trim() === ""}
                  onClick={() => editor.changeBodyMode(mode)}
                >
                  {BODY_MODE_TEXT[mode]}
                </Button>
              ))}
            </div>
          </div>
          {editor.bodyMode === BodyMode.PREVIEW ? (
            <div
              className={styles.preview}
              tabIndex={0}
              role="region"
              aria-labelledby="draft-body-label"
            >
              <MarkdownView text={editor.body} />
            </div>
          ) : (
            <MarkdownEditor
              label="이슈 본문"
              value={editor.body}
              onChange={editor.changeBody}
              height="100%"
              placeholder="직접 써도 돼요."
            />
          )}
        </div>
      </div>
      <DraftEditorFooter editor={editor} />
    </section>
  );
}
