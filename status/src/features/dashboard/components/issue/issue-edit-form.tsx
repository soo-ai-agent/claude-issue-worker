import type { ChangeEvent, JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { MarkdownEditor } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import { EngineLabel } from "@/config/engine";
import { issuePath, NEW_ISSUE_PATH } from "@/config/paths";
import { type IssueEditForm as IssueEditFormValue, useIssueEditForm } from "@/features/dashboard/hooks/use-issue-edit-form";
import type { Issue } from "@/types/github/issue";
import type { Label } from "@/types/github/label";
import styles from "@/components/ui/form.module.css";
import noteStyles from "./issue-edit.module.css";

/** 이슈의 제목과 본문을 고치는 칸입니다. 부모가 key 로 이슈마다 새로 만들어 처음 값을 한 번 넣어요. */
export function IssueEditForm({ issue }: { readonly issue: Issue }): JSX.Element {
  const form: IssueEditFormValue = useIssueEditForm(issue);
  // 저장하거나 취소하면 고친 글을 바로 볼 수 있게 본문 탭으로 돌아간다
  const bodyPath: string = issuePath(issue.number, "body");

  function handleTitleChange(event: ChangeEvent<HTMLInputElement>): void {
    form.changeTitle(event.target.value);
  }

  return (
    <Section card={false} divided title="이슈 고치기">
      {issue.state === "closed"
        ? (
          <p className={noteStyles.note} role="note">
            닫힌 이슈라 고쳐도 Claude 가 다시 일하지 않아요.
            더 할 일이 있으면 <Link to={NEW_ISSUE_PATH}>새 이슈</Link>로 맡겨 주세요.
          </p>
        )
        : (issue.labels.some((label: Label): boolean => label.name === EngineLabel.SENT)
          ? (
            <p className={noteStyles.note} role="note">
              이미 Claude 에게 넘긴 이슈라 본문을 고쳐도 다시 착수하지 않아요.
              답이나 바뀐 점은 <Link to={issuePath(issue.number, "overview")}>개요</Link>의 코멘트 칸에 남겨 주세요.
            </p>
          )
          : null)}
      <form className={styles.form} onSubmit={form.submit}>
        <label className={styles.field}>
          제목
          <input required value={form.title} onChange={handleTitleChange} />
        </label>
        <div className={styles.field}>
          <span>본문</span>
          <MarkdownEditor label="본문" value={form.body} onChange={form.changeBody} preview="live" height={420} />
        </div>
        {form.saveError === null ? null : <QueryErrorNotice error={form.saveError} />}
        <div className={styles.actions}>
          <Link className="button" to={bodyPath}>취소</Link>
          <Button type="submit" data-variant="primary" disabled={form.isSaving}>
            {form.isSaving ? "저장 중…" : "저장"}
          </Button>
        </div>
      </form>
    </Section>
  );
}
