import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, useState, type ChangeEvent, type JSX } from "react";
import { Link, useNavigate, useOutletContext, type NavigateFunction } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import styles from "@/components/ui/form.module.css";
import { MarkdownEditor } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import { REPOSITORY } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import noteStyles from "@/features/dashboard/components/issue/issue-edit.module.css";
import { useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { readPromptOptions } from "@/features/prompt/utils/prompt-options";
import type { IssueChange } from "@/lib/github/issue";
import { getWritingKey, loadStoredText, saveStoredText } from "@/lib/storage";
import type { Issue } from "@/types/github";
import type { IssueDetail } from "@/types/shared";
import { hasLabel } from "@/utils/claude-label";

export function IssueEditRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  return <EditForm key={detail.issue.number} issue={detail.issue} />;
}

function EditForm({ issue }: { issue: Issue }): JSX.Element {
  const navigate: NavigateFunction = useNavigate();
  const updating: UseMutationResult<Issue, Error, IssueChange> = useChangeIssue().updating;
  const draftKey: string = getWritingKey(REPOSITORY, `issue-edit:${issue.number}`);
  const [start] = useState<EditStart>((): EditStart => readEditStart(issue));
  const [storedDraft] = useState<EditDraft>((): EditDraft => loadEditDraft(draftKey, start));
  const isIssueSame: boolean = storedDraft.startTitle === start.title && storedDraft.startBody === start.body;
  const [title, setTitle] = useState<string>(isIssueSame ? storedDraft.title : start.title);
  const [body, setBody] = useState<string>(isIssueSame ? storedDraft.body : start.body);
  const [isOldDraftLeft, setIsOldDraftLeft] = useState<boolean>(!isIssueSame);
  const isClosed: boolean = issue.state === "closed";
  const isSentToClaude: boolean = hasLabel(issue, EngineLabel.SENT);

  function changeDraft(nextTitle: string, nextBody: string): void {
    setTitle(nextTitle);
    setBody(nextBody);
    setIsOldDraftLeft(false);
    saveEditDraft(draftKey, { title: nextTitle, body: nextBody, startTitle: start.title, startBody: start.body });
  }

  function removeEditDraft(): void {
    saveStoredText(draftKey, "");
  }

  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    updating.mutate(
      { issueNumber: issue.number, title: title.trim(), body: body + start.optionsLine },
      {
        onSuccess: (): void => {
          removeEditDraft();
          navigate(`/issues/${issue.number}/body`);
        },
      },
    );
  }

  return (
    <Section card={false} divided title="이슈 고치기">
      {isClosed ? (
        <p className={noteStyles.note} role="note">
          닫힌 이슈라 고쳐도 Claude 가 다시 일하지 않아요. 더 할 일이 있으면 <Link to="/issues/new">새 이슈</Link>로 맡겨 주세요.
        </p>
      ) : (
        <></>
      )}
      {!isClosed && isSentToClaude ? (
        <p className={noteStyles.note} role="note">
          이미 Claude 에게 넘긴 이슈라 본문을 고쳐도 다시 착수하지 않아요. 답이나 바뀐 점은 <Link to={`/issues/${issue.number}/overview`}>개요</Link>의 코멘트 칸에 남겨 주세요.
        </p>
      ) : (
        <></>
      )}
      {isIssueSame && isEdited(storedDraft) ? (
        <p className={noteStyles.note} role="note">
          저장하지 않은 글이 남아 있어 이어서 보여 드려요. 버리려면 「취소」를 눌러요.
        </p>
      ) : (
        <></>
      )}
      {isOldDraftLeft ? (
        <p className={noteStyles.note} role="note">
          저장하지 않은 글이 있지만 그 사이 이슈가 바뀌어 불러오지 않았어요. 여기서 새로 고치면 지켜 둔 글은 지워져요.{" "}
          <Button onClick={(): void => changeDraft(storedDraft.title, storedDraft.body)}>지켜 둔 글 불러오기</Button>
        </p>
      ) : (
        <></>
      )}
      <form className={styles.form} onSubmit={save}>
        <label className={styles.field}>
          제목
          <input required value={title} onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => changeDraft(event.target.value, body)} />
        </label>
        <div className={styles.field}>
          <span>본문</span>
          <MarkdownEditor label="본문" value={body} onChange={(nextBody: string): void => changeDraft(title, nextBody)} preview="live" height={420} />
        </div>
        {updating.isError ? <QueryErrorNotice error={updating.error} /> : <></>}
        <div className={styles.actions}>
          <Link className="button" to={`/issues/${issue.number}/body`} onClick={removeEditDraft}>
            취소
          </Link>
          <Button type="submit" data-variant="primary" disabled={updating.isPending}>
            {updating.isPending ? "저장 중…" : "저장"}
          </Button>
        </div>
      </form>
    </Section>
  );
}

interface EditStart {
  title: string;
  body: string;
  optionsLine: string;
}

function readEditStart(issue: Issue): EditStart {
  const body: string = readPromptOptions(issue.body).text;
  return { title: issue.title, body, optionsLine: issue.body.slice(body.length) };
}

interface EditDraft {
  title: string;
  body: string;
  startTitle: string;
  startBody: string;
}

function loadEditDraft(key: string, start: EditStart): EditDraft {
  const startDraft: EditDraft = { title: start.title, body: start.body, startTitle: start.title, startBody: start.body };
  try {
    const storedValue: unknown = JSON.parse(loadStoredText(key));
    return isEditDraft(storedValue) ? storedValue : startDraft;
  } catch {
    return startDraft;
  }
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
  saveStoredText(key, isEdited(draft) ? JSON.stringify(draft) : "");
}

function isEdited(draft: EditDraft): boolean {
  return draft.title !== draft.startTitle || draft.body !== draft.startBody;
}
