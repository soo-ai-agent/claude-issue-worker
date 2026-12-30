// 오른쪽 칸. Claude 가 쓴 초안의 제목과 본문을 고친다. 이슈로 맡기는 일은 바닥 줄이 한다
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import formStyles from "@/components/ui/form.module.css";
import { MarkdownEditor, MarkdownView } from "@/components/ui/markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import { CreateIssueFooter } from "@/features/dashboard/components/new-issue/create-issue-footer";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import { BodyMode } from "@/features/dashboard/types";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import { StatusTone } from "@/types/shared";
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
  const bodyFieldRef = useRef<HTMLDivElement>(null);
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

  function insertTemplate() {
    changeBody(BODY_TEMPLATE);
    // 누른 버튼이 사라지므로 초점을 본문 편집 칸으로 옮긴다. 본문이 비면 늘 편집 칸이 떠 있다
    bodyFieldRef.current?.querySelector("textarea")?.focus();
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
        <div ref={bodyFieldRef} className={`${formStyles.field} ${styles.bodyField}`}>
          <div className={styles.bodyHead}>
            <span id="draft-body-label">본문</span>
            {!hasBody && !isBusy && (
              <Button className={styles.template} onClick={insertTemplate}>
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
