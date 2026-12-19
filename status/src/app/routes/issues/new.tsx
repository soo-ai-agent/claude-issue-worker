import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { hasClaudeLabel } from "@/api/issue";
import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ISSUES_PATH, issuePath } from "@/config/dashboard";
import { useCreateIssue } from "@/features/dashboard/hooks/use-create-issue";
import { issueBody } from "@/features/dashboard/utils/checklist";
import type { NewIssue } from "@/types/dashboard";
import type { Issue } from "@/types/github";
import styles from "@styles/app/routes/form.module.css";

export function NewIssueRoute(): JSX.Element {
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [checklistText, setChecklistText] = useState<string>("");
  const [hasNoChecklist, setHasNoChecklist] = useState<boolean>(false);

  const create: UseMutationResult<Issue, Error, NewIssue> = useCreateIssue();

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const body: string = issueBody(description, checklistText);
    setHasNoChecklist(body === "");
    if (body === "") {
      return;
    }
    create.mutate({ title: title.trim(), body: body });
  }

  return (
    <section>
      <PageHeader title="새 이슈" description="Claude 에게 맡길 일을 적는 곳이에요. 완료 기준을 적으면 바로 착수해요.">{null}</PageHeader>
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          제목
          <input required value={title} onChange={(event): void => setTitle(event.target.value)} />
        </label>
        <label className={styles.field}>
          설명
          <textarea rows={4} value={description} onChange={(event): void => setDescription(event.target.value)} />
        </label>
        <label className={styles.field}>
          완료 기준 (한 줄에 하나)
          <textarea rows={4} value={checklistText} onChange={(event): void => setChecklistText(event.target.value)} />
        </label>
        <div className={styles.actions}>
          <button type="submit" data-variant="primary" disabled={create.isPending}>이슈 맡기기</button>
          <Link className="button" to={ISSUES_PATH}>취소</Link>
        </div>
      </form>
      {hasNoChecklist ? <p role="alert">완료 기준이 없습니다. 한 줄 이상 적어 주세요.</p> : null}
      {create.isError ? <QueryErrorNotice error={create.error} /> : null}
      {create.isSuccess
        ? <p role="status">이슈를 만들었어요: <Link to={issuePath(create.data.number, "overview")}>#{create.data.number}</Link></p>
        : null}
      {create.isSuccess && !hasClaudeLabel(create.data)
        ? <p role="alert">토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요. Claude 가 이 이슈를 맡지 않아요.</p>
        : null}
    </section>
  );
}
