import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useRef, type ChangeEvent, type JSX, type RefObject } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import formStyles from "@/components/ui/form.module.css";
import { MarkdownEditor, MarkdownView } from "@/components/ui/markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUE_AREAS, ISSUE_KINDS } from "@/config/engine";
import { CreateIssueFooter } from "@/features/dashboard/components/new-issue/create-issue-footer";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import { BodyMode, type IssueChoices } from "@/features/dashboard/types";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import { readIssueChoices, readSettingNames, writeIssueChoices } from "@/features/dashboard/utils/issue-choices";
import { settingsFileOptions, type SettingsFile } from "@/lib/github/settings";
import { StatusTone } from "@/types/shared";
import { getShortTimeText } from "@/utils/time";

const BODY_MODE_TEXT: Record<BodyMode, string> = {
  [BodyMode.PREVIEW]: "미리 보기",
  [BodyMode.EDIT]: "직접 고치기",
};

// 엔진과 readChecklist 가 「## 완료 기준」 제목을 찾는다
const BODY_TEMPLATE: string = "## 목표\n\n\n## 완료 기준\n\n- [ ] ";

interface DraftEditorProps {
  threadId: string;
  threadIssue: number;
  title: string;
  onChangeTitle: (title: string) => void;
  body: string;
  onChangeBody: (body: string) => void;
  bodyMode: BodyMode;
  onChangeBodyMode: (mode: BodyMode) => void;
  receivedAt: string;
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
}: DraftEditorProps): JSX.Element {
  const bodyFieldRef: RefObject<HTMLTextAreaElement | null> = useRef<HTMLTextAreaElement>(null);
  const checklistCount: number = readChecklist(body).length;
  const isReady: boolean = title.trim() !== "" && checklistCount > 0;
  const isEmpty: boolean = title === "" && body === "";
  const hasBody: boolean = body.trim() !== "";
  let shownMode: BodyMode = bodyMode;
  if (isBusy) {
    // Claude 가 답하는 동안 고친 글은 새 초안이 덮는다
    shownMode = BodyMode.PREVIEW;
  } else if (!hasBody) {
    shownMode = BodyMode.EDIT;
  }

  function changeBody(newBody: string): void {
    onChangeBody(newBody);
    onChangeBodyMode(BodyMode.EDIT);
  }

  function saveBodyField(field: HTMLTextAreaElement | null): void {
    bodyFieldRef.current = field;
  }

  function changeChoices(choices: IssueChoices): void {
    if (hasBody) {
      onChangeBody(writeIssueChoices(body, choices));
    } else {
      changeBody(writeIssueChoices(BODY_TEMPLATE, choices));
    }
  }

  function insertTemplate(): void {
    changeBody(BODY_TEMPLATE);
    bodyFieldRef.current?.focus();
  }

  return (
    <section className={styles.panel} aria-label="이슈 초안">
      <header className={styles.panelHead}>
        <h3>이슈 초안</h3>
        <StatusBadge tone={isReady ? StatusTone.OK : StatusTone.IDLE} label={getStatusText(isEmpty, checklistCount, receivedAt)} />
      </header>
      <div className={styles.draft}>
        <label className={formStyles.field}>
          <span>제목</span>
          <input
            value={title}
            placeholder="Claude 가 초안을 쓰면 채워져요"
            disabled={isBusy}
            onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => onChangeTitle(event.target.value)}
          />
        </label>
        <ChoiceFields choices={readIssueChoices(body)} isDisabled={isBusy} onChange={changeChoices} />
        <div className={`${formStyles.field} ${styles.bodyField}`}>
          <div className={styles.bodyHead}>
            <span id="draft-body-label">본문</span>
            {!hasBody && !isBusy ? (
              <Button className={styles.template} onClick={insertTemplate}>
                양식 넣기
              </Button>
            ) : (
              <></>
            )}
            <div className={styles.modes} role="group" aria-label="본문 보기 방식">
              {Object.values(BodyMode).map(
                (mode: BodyMode): JSX.Element => (
                  <Button key={mode} aria-pressed={shownMode === mode} disabled={isBusy || (mode === BodyMode.PREVIEW && !hasBody)} onClick={(): void => onChangeBodyMode(mode)}>
                    {BODY_MODE_TEXT[mode]}
                  </Button>
                ),
              )}
            </div>
          </div>
          {shownMode === BodyMode.PREVIEW ? (
            <DraftPreview body={body} />
          ) : (
            <MarkdownEditor fieldRef={saveBodyField} label="이슈 본문" value={body} onChange={changeBody} height="100%" placeholder="직접 써도 돼요." />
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

interface ChoiceFieldsProps {
  choices: IssueChoices;
  isDisabled: boolean;
  onChange: (choices: IssueChoices) => void;
}

function ChoiceFields({ choices, isDisabled, onChange }: ChoiceFieldsProps): JSX.Element {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useQuery(settingsFileOptions());
  const values: Record<string, string> = settingsQuery.data?.values ?? {};
  const kinds: string[] = makeOptions(ISSUE_KINDS, values.CLAUDE_ISSUE_KINDS ?? "", choices.kind === "" ? [] : [choices.kind]);
  const areas: string[] = makeOptions(ISSUE_AREAS, values.CLAUDE_ISSUE_AREAS ?? "", choices.areas);

  function changeArea(area: string, isChecked: boolean): void {
    const otherAreas: string[] = choices.areas.filter((name: string): boolean => name !== area);
    onChange({ ...choices, areas: isChecked ? [...otherAreas, area] : otherAreas });
  }

  return (
    <div className={styles.choices}>
      <div className={styles.kind}>
        <label htmlFor="draft-kind">종류</label>
        <select
          id="draft-kind"
          value={choices.kind}
          disabled={isDisabled}
          onChange={(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>): void => onChange({ ...choices, kind: event.target.value })}
        >
          <option value="">고르지 않음</option>
          {kinds.map(
            (kind: string): JSX.Element => (
              <option key={kind} value={kind}>
                {kind}
              </option>
            ),
          )}
        </select>
      </div>
      <fieldset className={styles.areas} disabled={isDisabled}>
        <legend>분야</legend>
        {areas.map(
          (area: string): JSX.Element => (
            <label key={area}>
              <input type="checkbox" checked={choices.areas.includes(area)} onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => changeArea(area, event.target.checked)} />
              {area}
            </label>
          ),
        )}
      </fieldset>
      <Link className={styles.addChoice} to="/settings/automation?part=issue">
        종류와 분야 더하기
      </Link>
      {settingsQuery.isPending ? <QueryLoading label="더한 종류와 분야를 불러오는 중이에요…" /> : <></>}
      {settingsQuery.isLoadingError ? <QueryErrorNotice error={settingsQuery.error} /> : <></>}
    </div>
  );
}

// 설정에서 지운 이름도 이 글이 쓰고 있으면 보여 준다
function makeOptions(defaultNames: readonly string[], settingText: string, chosenNames: readonly string[]): string[] {
  return [...new Set<string>([...defaultNames, ...readSettingNames(settingText), ...chosenNames])];
}

function DraftPreview({ body }: { body: string }): JSX.Element {
  return (
    <div className={styles.preview} tabIndex={0} role="region" aria-labelledby="draft-body-label">
      {body.trim() === "" ? <p className={formStyles.hint}>Claude 가 답하는 중이에요.</p> : <MarkdownView text={body} />}
    </div>
  );
}

function getStatusText(isEmpty: boolean, checklistCount: number, receivedAt: string): string {
  if (receivedAt !== "") {
    return `완료 기준 ${checklistCount}개 · ${getShortTimeText(receivedAt)} 받음`;
  }
  if (isEmpty) {
    return "아직 없어요";
  }
  return `완료 기준 ${checklistCount}개`;
}
