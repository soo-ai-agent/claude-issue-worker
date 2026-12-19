import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { hasClaudeLabel } from "@/api/issue";
import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ISSUES_PATH, issuePath } from "@/config/dashboard";
import { useCreateIssue } from "@/features/dashboard/hooks/use-create-issue";
import {
  CHECKLIST_HINTS,
  ISSUE_KIND_LABELS,
  ISSUE_SECTIONS,
  IssueKind,
  issuePrompt,
  missingSections,
  type PromptSection,
} from "@/features/dashboard/utils/issue-prompt";
import type { NewIssue } from "@/types/dashboard";
import type { Issue } from "@/types/github";
import styles from "@styles/app/routes/form.module.css";
import own from "@styles/app/routes/issues/new.module.css";

export function NewIssueRoute(): JSX.Element {
  const [kind, setKind] = useState<IssueKind>(IssueKind.FEATURE);
  const [title, setTitle] = useState<string>("");
  // ponytail: 절 글은 제목으로 모아 둔다. 종류를 바꿔도 같은 제목의 절(목표, 고칠 범위 등)은 그대로 남는다
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [checklistText, setChecklistText] = useState<string>("");
  const [problem, setProblem] = useState<string>("");

  const create: UseMutationResult<Issue, Error, NewIssue> = useCreateIssue();
  const sections: readonly PromptSection[] = ISSUE_SECTIONS[kind];
  const body: string = issuePrompt(
    sections.map((section: PromptSection) => ({ title: section.title, text: texts[section.title] ?? "" })),
    checklistText,
  );

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const missing: string[] = missingSections(kind, texts);
    if (body === "") {
      missing.push("완료 기준");
    }
    setProblem(missing.length === 0 ? "" : `${missing.join(", ")}을(를) 채워 주세요.`);
    if (missing.length === 0) {
      create.mutate({ title: title.trim(), body: body });
    }
  }

  return (
    <section>
      <PageHeader
        title="새 이슈"
        description="Claude 에게 맡길 일을 프롬프트처럼 나눠 적어요. 목표, 범위, 완료 기준이 구체적일수록 결과가 정확해요."
      >
        {null}
      </PageHeader>
      <form className={styles.form} onSubmit={submit}>
        <fieldset className={own.kinds}>
          <legend>종류</legend>
          {Object.values(IssueKind).map((value: IssueKind) => (
            <label key={value} className={own.kind}>
              <input type="radio" name="kind" value={value} checked={kind === value} onChange={(): void => setKind(value)} />
              {ISSUE_KIND_LABELS[value]}
            </label>
          ))}
        </fieldset>
        <label className={styles.field}>
          <span>제목 <span className={own.required}>필수</span></span>
          <input required value={title} placeholder="한 줄 요약. 예: 장바구니 할인 계산 추가" onChange={(event): void => setTitle(event.target.value)} />
        </label>
        {sections.map((section: PromptSection) => (
          <label key={section.title} className={styles.field}>
            <span>{section.title} {section.required === true ? <span className={own.required}>필수</span> : <span className={own.optional}>선택</span>}</span>
            <textarea
              rows={section.required === true ? 3 : 2}
              value={texts[section.title] ?? ""}
              placeholder={section.hint}
              aria-invalid={problem !== "" && section.required === true && (texts[section.title] ?? "").trim() === ""}
              onChange={(event): void => setTexts({ ...texts, [section.title]: event.target.value })}
            />
          </label>
        ))}
        <label className={styles.field}>
          <span>완료 기준 <span className={own.required}>필수</span> <small>한 줄에 하나. 테스터가 이 항목으로 테스트를 쓰고, 리뷰어가 이것과 구현을 대조해요.</small></span>
          <textarea
            rows={4}
            value={checklistText}
            placeholder={CHECKLIST_HINTS[kind]}
            aria-invalid={problem !== "" && body === ""}
            onChange={(event): void => setChecklistText(event.target.value)}
          />
        </label>
        <details className={own.preview}>
          <summary>Claude 가 받는 이슈 본문 미리 보기</summary>
          <pre>{body === "" ? "완료 기준을 한 줄 이상 적으면 여기에 본문이 보여요." : body}</pre>
        </details>
        <div className={styles.actions}>
          <button type="submit" data-variant="primary" disabled={create.isPending}>이슈 맡기기</button>
          <Link className="button" to={ISSUES_PATH}>취소</Link>
        </div>
      </form>
      {problem !== "" ? <p role="alert">{problem}</p> : null}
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
