// 이슈의 「고치기」 화면. 탭이 아니라 이슈 제목 줄의 「고치기」로 연다.
// 제목과 본문을 고쳐 GitHub 에 저장한다. 고치다 만 글은 브라우저에 지켜 둔다
import { useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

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
import { issueDetailOptions } from "@/lib/github/issue";
import { getWritingKey, loadStoredText, saveStoredText } from "@/lib/storage";
import type { Issue } from "@/types/github";

export function IssueEditRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
  if (detail === undefined) {
    return null;
  }
  // key 를 빼면 고치던 글이 옮겨 간 다른 이슈에 저장될 수 있다
  return <EditForm key={detail.issue.number} issue={detail.issue} />;
}

function EditForm({ issue }: { issue: Issue }) {
  const navigate = useNavigate();
  const { update } = useChangeIssue();
  const draftKey = getWritingKey(REPOSITORY, `issue-edit:${issue.number}`);
  // 고치기 시작했을 때 이슈의 제목과 본문. 화면을 열어 둔 사이 이슈를 다시 읽어도 처음 값을 쓴다
  const [startTitle] = useState(issue.title);
  const [startBody] = useState(() => readPromptOptions(issue.body ?? "").text);
  // 맡길 때 고른 모델과 노력이 적힌 숨은 끝 줄. 편집 칸에는 보이지 않고 저장할 때 그대로 다시 붙인다
  const [optionsLine] = useState((issue.body ?? "").slice(startBody.length));
  // 지켜 둔 글은 화면을 열 때 한 번만 읽는다
  const [storedDraft] = useState(() => loadEditDraft(draftKey));
  // 그 사이 이슈가 바뀌었으면 지켜 둔 글을 바로 쓰지 않는다. 저장하면 바뀐 이슈를 덮어쓰기 때문이다
  const isIssueSame = storedDraft?.startTitle === startTitle && storedDraft.startBody === startBody;
  const openedDraft = isIssueSame ? storedDraft : null;
  const [title, setTitle] = useState(openedDraft?.title ?? startTitle);
  const [body, setBody] = useState(openedDraft?.body ?? startBody);
  // 쓰지 않고 남겨 둔 글. 불러오거나 새로 고치기 시작하면 없어진다
  const [leftDraft, setLeftDraft] = useState(isIssueSame ? null : storedDraft);
  const isClosed = issue.state === "closed";
  const isSentToClaude = issue.labels.some((label) => label.name === EngineLabel.SENT);

  function changeTitle(nextTitle: string) {
    setTitle(nextTitle);
    setLeftDraft(null);
    saveEditDraft(draftKey, { title: nextTitle, body, startTitle, startBody });
  }

  function changeBody(nextBody: string) {
    setBody(nextBody);
    setLeftDraft(null);
    saveEditDraft(draftKey, { title, body: nextBody, startTitle, startBody });
  }

  function loadLeftDraft(draft: EditDraft) {
    setTitle(draft.title);
    setBody(draft.body);
    setLeftDraft(null);
    saveEditDraft(draftKey, { title: draft.title, body: draft.body, startTitle, startBody });
  }

  function removeEditDraft() {
    saveStoredText(draftKey, "");
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    update.mutate(
      { issueNumber: issue.number, title: title.trim(), body: body + optionsLine },
      {
        onSuccess: () => {
          removeEditDraft();
          navigate(getIssuePath(issue.number, "body"));
        },
      },
    );
  }

  return (
    <Section card={false} divided title="이슈 고치기">
      {isClosed && (
        <p className={noteStyles.note} role="note">
          닫힌 이슈라 고쳐도 Claude 가 다시 일하지 않아요. 더 할 일이 있으면{" "}
          <Link to={NEW_ISSUE_PATH}>새 이슈</Link>로 맡겨 주세요.
        </p>
      )}
      {!isClosed && isSentToClaude && (
        <p className={noteStyles.note} role="note">
          이미 Claude 에게 넘긴 이슈라 본문을 고쳐도 다시 착수하지 않아요. 답이나 바뀐 점은{" "}
          <Link to={getIssuePath(issue.number, "overview")}>개요</Link>의 코멘트 칸에 남겨 주세요.
        </p>
      )}
      {openedDraft !== null && (
        <p className={noteStyles.note} role="note">
          저장하지 않은 글이 남아 있어 이어서 보여 드려요. 버리려면 「취소」를 눌러요.
        </p>
      )}
      {leftDraft !== null && (
        <p className={noteStyles.note} role="note">
          저장하지 않은 글이 있지만 그 사이 이슈가 바뀌어 불러오지 않았어요. 여기서 새로 고치면 지켜
          둔 글은 지워져요.{" "}
          <Button onClick={() => loadLeftDraft(leftDraft)}>지켜 둔 글 불러오기</Button>
        </p>
      )}
      <form className={styles.form} onSubmit={save}>
        <label className={styles.field}>
          제목
          <input required value={title} onChange={(event) => changeTitle(event.target.value)} />
        </label>
        <div className={styles.field}>
          <span>본문</span>
          <MarkdownEditor
            label="본문"
            value={body}
            onChange={changeBody}
            preview="live"
            height={420}
          />
        </div>
        {update.isError && <QueryErrorNotice error={update.error} />}
        <div className={styles.actions}>
          <Link
            className="button"
            to={getIssuePath(issue.number, "body")}
            onClick={removeEditDraft}
          >
            취소
          </Link>
          <Button type="submit" data-variant="primary" disabled={update.isPending}>
            {update.isPending ? "저장 중…" : "저장"}
          </Button>
        </div>
      </form>
    </Section>
  );
}

// 고치다 만 제목과 본문. 다른 탭을 보고 와도 이어 쓰게 브라우저에 지켜 둔다
interface EditDraft {
  title: string;
  body: string;
  // 고치기 시작했을 때 이슈의 제목과 본문. 그 사이 이슈가 바뀌었으면 이 글을 바로 쓰지 않는다
  startTitle: string;
  startBody: string;
}

// 지켜 둔 글이 없거나 깨졌으면 null 을 돌려준다
function loadEditDraft(key: string): EditDraft | null {
  const text = loadStoredText(key);
  if (text === "") {
    return null;
  }
  let draft: unknown;
  try {
    draft = JSON.parse(text);
  } catch {
    // 지켜 둔 글이 깨졌으면 쓰지 않는다
    return null;
  }
  return isEditDraft(draft) ? draft : null;
}

// 브라우저에 저장한 글의 모양이 하나라도 다르면 쓰지 않는다
function isEditDraft(value: unknown): value is EditDraft {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const hasTitle = "title" in value && typeof value.title === "string";
  const hasBody = "body" in value && typeof value.body === "string";
  const hasStartTitle = "startTitle" in value && typeof value.startTitle === "string";
  const hasStartBody = "startBody" in value && typeof value.startBody === "string";
  return hasTitle && hasBody && hasStartTitle && hasStartBody;
}

// 처음 그대로면 지킬 글이 없어 지켜 둔 것을 지운다
function saveEditDraft(key: string, draft: EditDraft) {
  const isChanged = draft.title !== draft.startTitle || draft.body !== draft.startBody;
  saveStoredText(key, isChanged ? JSON.stringify(draft) : "");
}
