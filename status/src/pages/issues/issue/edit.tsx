import { type FormEvent, useState, type ChangeEvent, type JSX } from "react";
import { Link, useNavigate, useOutletContext, type NavigateFunction } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import styles from "@/components/ui/form.module.css";
import { MarkdownEditor } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import { REPOSITORY } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import { getIssuePath, NEW_ISSUE_PATH } from "@/config/paths";
import noteStyles from "@/features/dashboard/components/issue/issue-edit.module.css";
import { useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { readPromptOptions } from "@/features/prompt/utils/prompt-options";
import { getWritingKey, loadStoredText, saveStoredText } from "@/lib/storage";
import type { Issue } from "@/types/github/issue";
import type { IssueDetail } from "@/types/issue-detail";
import { hasLabel } from "@/utils/claude-label";
import { ButtonLink } from "@/components/ui/button-link";

export function IssueEditRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  // key 를 빼면 고치던 글이 옮겨 간 다른 이슈에 저장될 수 있다
  return <EditForm key={detail.issue.number} issue={detail.issue} />;
}

function EditForm({ issue }: { issue: Issue }): JSX.Element {
  const navigate: NavigateFunction = useNavigate();
  const { update } = useChangeIssue();
  const draftKey: string = getWritingKey(REPOSITORY, `issue-edit:${issue.number}`);
  // 화면을 열어 둔 사이 이슈를 다시 읽어도 고치기 시작했을 때의 값을 쓴다
  const [startTitle] = useState<string>(issue.title);
  const [startBody] = useState<string>((): string => readPromptOptions(issue.body ?? "").text);
  const [optionsLine] = useState<string>((issue.body ?? "").slice(startBody.length));
  const [storedDraft] = useState<EditDraft | null>((): EditDraft | null => loadEditDraft(draftKey));
  // 그 사이 이슈가 바뀌었는데 지켜 둔 글을 저장하면 바뀐 이슈를 덮어쓴다
  const isIssueSame: boolean = storedDraft?.startTitle === startTitle && storedDraft.startBody === startBody;
  const openedDraft: EditDraft | null = isIssueSame ? storedDraft : null;
  const [title, setTitle] = useState<string>(openedDraft?.title ?? startTitle);
  const [body, setBody] = useState<string>(openedDraft?.body ?? startBody);
  const [leftDraft, setLeftDraft] = useState<EditDraft | null>(isIssueSame ? null : storedDraft);
  const isClosed: boolean = issue.state === "closed";
  const isSentToClaude: boolean = hasLabel(issue, EngineLabel.SENT);

  function changeTitle(nextTitle: string): void {
    setTitle(nextTitle);
    setLeftDraft(null);
    saveEditDraft(draftKey, { title: nextTitle, body, startTitle, startBody });
  }

  function changeBody(nextBody: string): void {
    setBody(nextBody);
    setLeftDraft(null);
    saveEditDraft(draftKey, { title, body: nextBody, startTitle, startBody });
  }

  function loadLeftDraft(draft: EditDraft): void {
    setTitle(draft.title);
    setBody(draft.body);
    setLeftDraft(null);
    saveEditDraft(draftKey, { title: draft.title, body: draft.body, startTitle, startBody });
  }

  function removeEditDraft(): void {
    saveStoredText(draftKey, "");
  }

  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    update.mutate(
      { issueNumber: issue.number, title: title.trim(), body: body + optionsLine },
      {
        onSuccess: (): void => {
          removeEditDraft();
          navigate(getIssuePath(issue.number, "body"));
        },
      },
    );
  }

  return (
    <Section card={false} divided title="이슈 고치기">
      {isClosed ? (
        <p className={noteStyles.note} role="note">
          닫힌 이슈라 고쳐도 Claude 가 다시 일하지 않아요. 더 할 일이 있으면 <Link to={NEW_ISSUE_PATH}>새 이슈</Link>로 맡겨 주세요.
        </p>
      ) : (
        <></>
      )}
      {!isClosed && isSentToClaude ? (
        <p className={noteStyles.note} role="note">
          이미 Claude 에게 넘긴 이슈라 본문을 고쳐도 다시 착수하지 않아요. 답이나 바뀐 점은 <Link to={getIssuePath(issue.number, "overview")}>개요</Link>의 코멘트 칸에 남겨 주세요.
        </p>
      ) : (
        <></>
      )}
      {openedDraft !== null ? (
        <p className={noteStyles.note} role="note">
          저장하지 않은 글이 남아 있어 이어서 보여 드려요. 버리려면 「취소」를 눌러요.
        </p>
      ) : (
        <></>
      )}
      {leftDraft !== null ? (
        <p className={noteStyles.note} role="note">
          저장하지 않은 글이 있지만 그 사이 이슈가 바뀌어 불러오지 않았어요. 여기서 새로 고치면 지켜 둔 글은 지워져요.{" "}
          <Button onClick={(): void => loadLeftDraft(leftDraft)}>지켜 둔 글 불러오기</Button>
        </p>
      ) : (
        <></>
      )}
      <form className={styles.form} onSubmit={save}>
        <label className={styles.field}>
          제목
          <input required value={title} onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => changeTitle(event.target.value)} />
        </label>
        <div className={styles.field}>
          <span>본문</span>
          <MarkdownEditor label="본문" value={body} onChange={changeBody} preview="live" height={420} />
        </div>
        {update.isError ? <QueryErrorNotice error={update.error} /> : <></>}
        <div className={styles.actions}>
          <ButtonLink to={getIssuePath(issue.number, "body")} onClick={removeEditDraft}>
            취소
          </ButtonLink>
          <Button type="submit" data-variant="primary" disabled={update.isPending}>
            {update.isPending ? "저장 중…" : "저장"}
          </Button>
        </div>
      </form>
    </Section>
  );
}

interface EditDraft {
  title: string;
  body: string;
  startTitle: string;
  startBody: string;
}

function loadEditDraft(key: string): EditDraft | null {
  const text: string = loadStoredText(key);
  if (text === "") {
    return null;
  }
  let draft: unknown;
  try {
    draft = JSON.parse(text);
  } catch {
    return null;
  }
  return isEditDraft(draft) ? draft : null;
}

function isEditDraft(value: unknown): value is EditDraft {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const hasTitle: boolean = "title" in value && typeof value.title === "string";
  const hasBody: boolean = "body" in value && typeof value.body === "string";
  const hasStartTitle: boolean = "startTitle" in value && typeof value.startTitle === "string";
  const hasStartBody: boolean = "startBody" in value && typeof value.startBody === "string";
  return hasTitle && hasBody && hasStartTitle && hasStartBody;
}

function saveEditDraft(key: string, draft: EditDraft): void {
  const isChanged: boolean = draft.title !== draft.startTitle || draft.body !== draft.startBody;
  saveStoredText(key, isChanged ? JSON.stringify(draft) : "");
}
