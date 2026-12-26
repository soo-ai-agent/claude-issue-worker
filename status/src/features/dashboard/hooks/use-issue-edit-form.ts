import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { type NavigateFunction, useNavigate } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import { type ChangeIssue, useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import type { IssueChange } from "@/types/issue-change";
import type { Issue } from "@/types/github/issue";

export interface IssueEditForm {
  readonly title: string;
  readonly body: string;
  readonly changeTitle: (title: string) => void;
  readonly changeBody: (body: string) => void;
  readonly submit: (event: FormEvent<HTMLFormElement>) => void;
  readonly isSaving: boolean;
  readonly saveError: Error | null;
}

export function useIssueEditForm(issue: Issue): IssueEditForm {
  const navigate: NavigateFunction = useNavigate();
  const [title, setTitle] = useState<string>(issue.title);
  const [body, setBody] = useState<string>(issue.body ?? "");
  const changeIssue: ChangeIssue = useChangeIssue();
  const update: UseMutationResult<Issue, Error, IssueChange> = changeIssue.update;

  function openBodyTab(): void {
    void navigate(getIssuePath(issue.number, "body"));
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    update.mutate({ issueNumber: issue.number, title: title.trim(), body: body }, { onSuccess: openBodyTab });
  }

  return {
    title: title,
    body: body,
    changeTitle: setTitle,
    changeBody: setBody,
    submit: submit,
    isSaving: update.isPending,
    saveError: update.isError ? update.error : null,
  };
}
