import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { MarkdownEditor } from "@/components/ui/markdown";
import { issuePath } from "@/config/dashboard";
import { DetailSection } from "@/features/dashboard/components/detail-section";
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
    <DetailSection title="이슈 고치기" description="제목과 본문을 고쳐 GitHub 이슈에 바로 저장해요. 본문은 마크다운으로 쓰고 오른쪽에서 미리 볼 수 있어요.">
      {issue.labels.some((label) => label.name === "claude-sent")
        ? (
          <p className={noteStyles.note} role="note">
            이미 Claude 에게 넘긴 이슈라 본문을 고쳐도 다시 착수하지 않아요.
            답이나 바뀐 점은 <Link to={overviewPath}>개요</Link>의 코멘트 칸에 남겨 주세요.
          </p>
        )
        : null}
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          제목
          <input required value={title} onChange={(event): void => setTitle(event.target.value)} />
        </label>
        <div className={styles.field}>
          <span>본문</span>
          <MarkdownEditor label="본문" value={body} onChange={setBody} preview="live" height={420} />
        </div>
        <div className={styles.actions}>
          <button type="submit" data-variant="primary" disabled={update.isPending}>저장</button>
          <Link className="button" to={overviewPath}>취소</Link>
        </div>
      </form>
      {update.isError ? <QueryErrorNotice error={update.error} /> : null}
    </DetailSection>
  );
}
