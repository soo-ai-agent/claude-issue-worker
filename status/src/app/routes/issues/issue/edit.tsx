import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { issuePath } from "@/config/dashboard";
import { type ChangeIssue, useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import type { IssueChange, IssueDetail } from "@/types/dashboard";
import type { Issue } from "@/types/github";
import styles from "@styles/app/routes/form.module.css";

function bodyOfIssue(issue: Issue): string {
  if (issue.body === null) {
    return "";
  }
  return issue.body;
}

export function IssueEditRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const issue: Issue = detail.issue;
  const navigate: ReturnType<typeof useNavigate> = useNavigate();
  const overviewPath: string = issuePath(issue.number, "overview");
  const [title, setTitle] = useState<string>(issue.title);
  const [body, setBody] = useState<string>(() => bodyOfIssue(issue));

  const changeIssue: ChangeIssue = useChangeIssue();
  const update: UseMutationResult<Issue, Error, IssueChange> = changeIssue.update;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    update.mutate(
      { issueNumber: issue.number, title: title.trim(), body: body },
      { onSuccess: (): void => void navigate(overviewPath) },
    );
  }

  return (
    <section>
      <h3>이슈 고치기</h3>
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          제목
          <input required value={title} onChange={(event): void => setTitle(event.target.value)} />
        </label>
        <label className={styles.field}>
          본문
          <textarea rows={12} value={body} onChange={(event): void => setBody(event.target.value)} />
        </label>
        <div className={styles.actions}>
          <button type="submit" data-variant="primary" disabled={update.isPending}>저장</button>
          <Link className="button" to={overviewPath}>취소</Link>
        </div>
      </form>
      {update.isError ? <QueryErrorNotice error={update.error} /> : null}
    </section>
  );
}
