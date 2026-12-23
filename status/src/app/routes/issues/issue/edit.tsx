import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { MarkdownEditor } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import { issuePath, NEW_ISSUE_PATH } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import { type ChangeIssue, useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import type { IssueChange, IssueDetail } from "@/types/dashboard";
import type { Issue } from "@/types/github";
import styles from "@styles/app/routes/form.module.css";
import noteStyles from "@styles/app/routes/issues/issue/edit.module.css";

function bodyOfIssue(issue: Issue): string {
  if (issue.body === null) {
    return "";
  }
  return issue.body;
}

export function IssueEditRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  // 다른 이슈로 옮겨 가면 key 로 고치던 제목과 본문을 버리고 그 이슈의 글로 새로 시작한다
  return <IssueEditForm key={detail.issue.number} issue={detail.issue} />;
}

function IssueEditForm({ issue }: { readonly issue: Issue }): JSX.Element {
  const navigate: ReturnType<typeof useNavigate> = useNavigate();
  const overviewPath: string = issuePath(issue.number, "overview");
  // 저장하거나 취소하면 고친 글을 바로 볼 수 있게 본문 탭으로 돌아간다
  const bodyPath: string = issuePath(issue.number, "body");
  const [title, setTitle] = useState<string>(issue.title);
  const [body, setBody] = useState<string>(() => bodyOfIssue(issue));

  const changeIssue: ChangeIssue = useChangeIssue();
  const update: UseMutationResult<Issue, Error, IssueChange> = changeIssue.update;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    update.mutate(
      { issueNumber: issue.number, title: title.trim(), body: body },
      { onSuccess: (): void => void navigate(bodyPath) },
    );
  }

  return (
    <Section card={false} divided title="이슈 고치기" description="제목과 본문을 고쳐 GitHub 이슈에 바로 저장해요. 본문은 마크다운으로 쓰고 오른쪽에서 미리 볼 수 있어요.">
      {issue.state === "closed"
        ? (
          <p className={noteStyles.note} role="note">
            닫힌 이슈라 고쳐도 Claude 가 다시 일하지 않아요.
            더 할 일이 있으면 <Link to={NEW_ISSUE_PATH}>새 이슈</Link>로 맡겨 주세요.
          </p>
        )
        : (issue.labels.some((label) => label.name === EngineLabel.SENT)
          ? (
            <p className={noteStyles.note} role="note">
              이미 Claude 에게 넘긴 이슈라 본문을 고쳐도 다시 착수하지 않아요.
              답이나 바뀐 점은 <Link to={overviewPath}>개요</Link>의 코멘트 칸에 남겨 주세요.
            </p>
          )
          : null)}
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          제목
          <input required value={title} onChange={(event): void => setTitle(event.target.value)} />
        </label>
        <div className={styles.field}>
          <span>본문</span>
          <MarkdownEditor label="본문" value={body} onChange={setBody} preview="live" height={420} />
        </div>
        {update.isError ? <QueryErrorNotice error={update.error} /> : null}
        <div className={styles.actions}>
          <Link className="button" to={bodyPath}>취소</Link>
          <button type="submit" data-variant="primary" disabled={update.isPending}>
            {update.isPending ? "저장 중…" : "저장"}
          </button>
        </div>
      </form>
    </Section>
  );
}
