import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import { useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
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
  const navigate = useNavigate();
  const [title, setTitle] = useState(issue.title);
  const [body, setBody] = useState(issue.body ?? "");
  const changeIssue = useChangeIssue();
  const update = changeIssue.update;

  function openBodyTab() {
    void navigate(getIssuePath(issue.number, "body"));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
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
