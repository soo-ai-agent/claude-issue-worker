// 이슈의 「고치기」 탭. 제목과 본문을 고쳐 GitHub 에 저장한다
import { useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import styles from "@/components/ui/form.module.css";
import { MarkdownEditor } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import { EngineLabel } from "@/config/engine";
import { getIssuePath, NEW_ISSUE_PATH } from "@/config/paths";
import noteStyles from "@/features/dashboard/components/issue/issue-edit.module.css";
import { useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { issueDetailOptions } from "@/lib/github/issue";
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
  const [title, setTitle] = useState(issue.title);
  const [body, setBody] = useState(issue.body ?? "");
  const isClosed = issue.state === "closed";
  const isSentToClaude = issue.labels.some((label) => label.name === EngineLabel.SENT);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    update.mutate(
      { issueNumber: issue.number, title: title.trim(), body },
      { onSuccess: () => navigate(getIssuePath(issue.number, "body")) },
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
      <form className={styles.form} onSubmit={save}>
        <label className={styles.field}>
          제목
          <input required value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <div className={styles.field}>
          <span>본문</span>
          <MarkdownEditor
            label="본문"
            value={body}
            onChange={setBody}
            preview="live"
            height={420}
          />
        </div>
        {update.isError && <QueryErrorNotice error={update.error} />}
        <div className={styles.actions}>
          <Link className="button" to={getIssuePath(issue.number, "body")}>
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
